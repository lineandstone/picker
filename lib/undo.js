// Every change Picker makes can be taken back (founder 12-06: "决定错了能反悔吗"). Before Picker writes a file in a
// run (fix_style, unify_tokens, confirm_style, unify_icons), the file as it was is kept in .picker/undo/ on this
// computer. `undo` puts the files of the latest run back, one run per call, newest first. A file changed again after
// the run is not overwritten unless the user says so. Nothing leaves this computer.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, rmSync, unlinkSync, appendFileSync } from 'node:fs';
import { join, relative, resolve, isAbsolute, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { ignore, appendChange } from './report.js';
import { t, langOf } from './i18n.js';

const KEEP = 20;
const hash = (b) => (b == null ? null : createHash('sha1').update(b).digest('hex'));
const read = (f) => { try { return readFileSync(f); } catch { return null; } };
let run = null;

// Picker's own bookkeeping files are not part of a change
const own = (rel) => /^\.picker\/(undo\/|report\.|screens\/|CHANGES\.md$|timeline\.jsonl$|\.gitignore$|style\.draft\.json$|decisions\.json$|preview\.html$|try-)/.test(rel);

// true while a run is open (the page's buttons wait, so two changes never mix in one undo step)
export const busy = () => !!run;
export function begin(root, tool, label) { run = { root: resolve(root), tool, label, at: new Date().toISOString(), files: new Map() }; return run; }
// called before every write while a run is open
export function track(file) {
  if (!run) return;
  const abs = isAbsolute(file) ? file : resolve(run.root, file), rel = relative(run.root, abs).split('\\').join('/');
  if (rel.startsWith('..') || own(rel) || run.files.has(rel)) return;
  run.files.set(rel, read(abs));
}
// a run whose files are edited by the assistant afterwards (icons): keep them now
export function keep(files) { for (const f of files) track(f); }

export function end(summary) {
  const r = run; run = null;
  if (!r || !r.files.size) return null;
  const id = r.at.replace(/[:.]/g, '-'), dir = join(r.root, '.picker', 'undo', id);
  mkdirSync(dir, { recursive: true });
  const files = [];
  for (const [rel, before] of r.files) {
    const name = String(files.length);
    if (before != null) writeFileSync(join(dir, name), before);
    // the file as Picker left it; null for icon runs, where the assistant edits after this
    const after = r.tool === 'unify_icons' ? null : hash(read(join(r.root, rel)));
    files.push({ file: rel, saved: before != null ? name : null, existed: before != null, after });
  }
  writeFileSync(join(dir, 'run.json'), JSON.stringify({ tool: r.tool, label: summary || r.label, at: r.at, files }, null, 1));
  try { ignore(r.root, ['undo/']); } catch {}
  // keep the last few runs
  const all = runs(r.root); for (const old of all.slice(KEEP)) rmSync(join(r.root, '.picker', 'undo', old.id), { recursive: true, force: true });
  return id;
}

// a run whose every place was taken back one by one: nothing left to undo
export function dropRun(root, id) { if (/^[\w-]+$/.test(String(id))) rmSync(join(resolve(root), '.picker', 'undo', String(id)), { recursive: true, force: true }); }

export function runs(root) {
  const base = join(resolve(root), '.picker', 'undo'); let ids = [];
  try { ids = readdirSync(base).filter((x) => existsSync(join(base, x, 'run.json'))); } catch {}
  return ids.sort().reverse().map((id) => ({ id, ...JSON.parse(readFileSync(join(base, id, 'run.json'), 'utf8')) }));
}

const NAMES = { unify_icons: 'icon unify', unify_tokens: 'colour and token unify', fix_style: 'style fix', confirm_style: 'project style change', keep: 'place left on purpose' };
// undo the latest run: first call says what will happen, confirm: true does it
export function undo({ path, confirm = false, force = false, file, line, id } = {}) {
  const root = resolve(path || process.cwd());
  if (file) return undoOne(root, String(file).replace(/\\/g, '/').replace(/^\.\//, ''), +line, confirm);
  const list = runs(root);
  if (!list.length) return { summary: 'Nothing to undo: Picker has not changed this project on this computer.' };
  const r = id ? list.find((x) => x.id === id) : list[0];
  if (!r) return { error: 'gone', summary: 'That change can no longer be undone (it was undone already, or is older than the last 20).' };
  const when = r.at.slice(0, 16).replace('T', ' ') + ' UTC';
  const changedSince = r.files.filter((f) => f.after && hash(read(join(root, f.file))) !== f.after).map((f) => f.file);
  const what = `the ${NAMES[r.tool] || r.tool} from ${when} (${r.label || `${r.files.length} files`})`;
  if (!confirm) return {
    summary: `Will undo ${what}: ${r.files.length} file${r.files.length === 1 ? '' : 's'} go back to how they were.${changedSince.length ? ` ${changedSince.length} of them changed again since then and stay as they are unless you say so: ${changedSince.slice(0, 5).join(', ')}.` : ''}${r.tool === 'unify_icons' ? ' Edits made to these files after the icon change are undone too.' : ''} Continue?`,
    files: r.files.map((f) => f.file),
    next: `Show the user the summary line and ask once. On yes call undo with confirm: true${changedSince.length ? ' (add force: true only if the user wants the changed files put back too)' : ''}.`,
  };
  const dir = join(root, '.picker', 'undo', r.id), done = [], skipped = [];
  for (const f of r.files) {
    if (!force && changedSince.includes(f.file)) { skipped.push(f.file); continue; }
    const abs = join(root, f.file);
    if (f.existed) { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, readFileSync(join(dir, f.saved))); } else { try { unlinkSync(abs); } catch {} }
    done.push(f.file);
  }
  rmSync(dir, { recursive: true, force: true });
  try { const L = langOf(root), w = L === 'en' ? what : `${t(L, 'tool.' + r.tool)}（${when}）`; appendChange(root, `\n## ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${t(L, 'undone')}\n${t(L, 'undo.what', w, done.length, skipped.length)}\n`); } catch {}
  const more = runs(root).length;
  return { summary: `Undone: ${done.length} file${done.length === 1 ? '' : 's'} back to how they were before ${what}.${skipped.length ? ` Left as they are (changed since): ${skipped.join(', ')}.` : ''}${more ? ` ${more} earlier change${more === 1 ? '' : 's'} can still be undone.` : ''}`, files: done, skipped };
}

// One change, from the before/after page ("Picker, undo the change in FILE line N"): the latest change recorded for
// that line in CHANGES.md goes back, if the line still holds what Picker wrote.
function undoOne(root, file, line, confirm) {
  let log = ''; try { log = readFileSync(join(root, '.picker', 'CHANGES.md'), 'utf8'); } catch {}
  const esc = file.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hits = [...log.matchAll(new RegExp(`^- ${esc}:${line || '\\d+'} (.+?) → (.+)$`, 'gm'))];
  if (!hits.length) return { summary: `Picker has no recorded change in ${file}${line ? ` line ${line}` : ''}.` };
  const [, ln, from, to] = hits[hits.length - 1][0].match(/:(\d+) (.+?) → (.+)$/);
  const abs = join(root, file), text = read(abs)?.toString('utf8');
  const lines = text == null ? [] : text.split('\n'), cur = lines[+ln - 1];
  if (cur == null || !cur.includes(to)) return { summary: `${file} line ${ln} no longer has ${to}, so there is nothing to put back there.` };
  if (!confirm) return { summary: `Will put ${file} line ${ln} back from ${to} to ${from}. Continue?`, next: 'Show the user the summary line and ask once. On yes call undo again with the same file and line and confirm: true.' };
  lines[+ln - 1] = cur.replace(to, from); writeFileSync(abs, lines.join('\n'));
  { const L = langOf(root); appendChange(root, `\n## ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${t(L, 'undone')}\n- ${file}:${ln} ${to} → ${from} ${t(L, 'line.back')}\n`); }
  return { summary: `Put back: ${file} line ${ln} is ${from} again.` };
}
