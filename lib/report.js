// What Picker did, told three ways (founder 12-06): one line in the chat with a link, a before/after page on this
// computer (.picker/report.html: fixed / left on purpose / needs a look, conclusions only), and one entry per run in
// .picker/CHANGES.md so the whole team can see it. Everything stays on this computer.
import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync, readdirSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';
import { styleOf, forPage, moment } from './share.js';
import { t, langOf } from './i18n.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const DIR = '.picker', PAGE = 'report.html', DATA = 'report.json', LOG = 'CHANGES.md';
const BUY = 'https://lineandstoneco.com/picker/?utm_source=picker&utm_medium=report';
const MAX = 400; // places per column on the page

// the source line around a place, so the page can show before and after side by side
function lineOf(root, file, line) {
  try { return readFileSync(join(root, file), 'utf8').split(/\r?\n/)[line - 1] ?? null; } catch { return null; }
}
const clip = (s) => (s == null ? null : s.length > 240 ? s.slice(0, 240) + '…' : s);

// From an engine result (report: { fixed, kept, review }) or the icon unify result (changes, keep).
export function fromIcons(r) {
  return {
    fixed: (r.changes || []).flatMap((c) => (c.lines && c.lines.length ? c.lines : [c.importLine]).map((line) => ({ file: c.file, line, kind: 'icon', from: `${c.from.icon} (${c.from.library})`, to: c.to.icon }))),
    kept: (r.keep || []).map((k) => ({ file: k.file, line: (k.lines || [])[0] || k.importLine, kind: 'icon', value: k.from.icon, group: 'no-match' })),
    review: [],
  };
}

export function writeReport(root, { tool, report, plan = 'free', applied = true, preview = false, screens = [], rid = null, extra = null, launch = false }) {
  if (!report) return null;
  const { fixed = [], kept = [], review = [] } = report;
  if (!fixed.length && !kept.length && !review.length) return null;
  const at = new Date().toISOString();
  const data = {
    v: 1, lang: langOf(root), tool, at, plan, applied, ...(preview ? { preview: true } : {}), timeline: 'timeline.html', ...(rid ? { snapshot: `report-${rid}.html` } : {}),
    counts: { fixed: fixed.length, kept: kept.reduce((n, k) => n + (k.places || 1), 0), review: review.length },
    fixed: fixed.slice(0, MAX).map((c) => {
      // a Free preview: the code is unchanged, so show the line as it is and as Picker Pro would write it
      if (preview) { const ln = clip(lineOf(root, c.file, c.line)); return { ...c, before: ln, after: ln && c.from != null && ln.includes(String(c.from)) ? ln.replace(String(c.from), String(c.to)) : null }; }
      const after = applied ? clip(lineOf(root, c.file, c.line)) : null;
      // icon changes are made by the assistant after this, so the "after" line is not known yet
      return { ...c, before: after && c.to && after.includes(c.to) ? after.replace(c.to, c.from) : null, after };
    }),
    kept: kept.slice(0, MAX),
    review: review.slice(0, MAX).map((i) => ({ ...i, code: clip(lineOf(root, i.file, i.line)) })),
    // places off the style before and after this run, by kind
    totals: report.totals || { before: {}, after: {} },
    // the user's own screens (when the app runs locally): images in .picker/screens/, marks in page pixels
    // the first screen's after image also inline, so the share card can draw it (a canvas with a file:// image cannot be saved)
    screens: screens.map((x, i) => { if (i) return x; const inl = (p) => { try { return p ? 'data:image/webp;base64,' + readFileSync(join(root, DIR, p)).toString('base64') : null; } catch { return null; } };
      const a = inl(x.after), b = inl(x.before); return { ...x, ...(a ? { afterData: a } : {}), ...(b ? { beforeData: b } : {}) }; }),
    // the share card: drawn in the project's own style, headline from what changed most, offered at three moments only
    ...(report.variety ? { variety: report.variety } : {}),
    ...(() => { try { const st = forPage(styleOf(root), 'fonts'); return st ? { style: st } : {}; } catch { return {}; } })(),
    ...(() => { try { const m = moment(root, { report: applied && tool !== 'check_ui' ? report : null, launch }); return m ? { moment: m } : {}; } catch { return {}; } })(),
    project: root.split(/[\\/]/).slice(-2).join('/'),
    ...(extra || {}),
    fix: plan === 'free' ? { label: 'Fix these with Picker Pro', url: BUY } : { label: 'Fix these', say: 'Picker, fix the places in the report' },
  };
  const dir = join(root, DIR); mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, DATA), JSON.stringify(data, null, 1));
  // clicks on earlier pages stay (kept and changed places do not come back); an "undone" mark does not carry over
  try { const f = join(dir, 'decisions.json'), d = JSON.parse(readFileSync(f, 'utf8')); for (const k in d) if (d[k].state === 'undone') delete d[k]; writeFileSync(f, JSON.stringify(d, null, 1)); } catch {}
  let page; try { page = readFileSync(join(HERE, 'report-page.html'), 'utf8'); } catch { page = '<!doctype html><meta charset="utf-8"><title>Picker report</title><pre id="d"></pre><script>document.getElementById("d").textContent=JSON.stringify(PICKER_REPORT,null,1)</script>'; }
  const html = page.replace('/*PICKER_REPORT*/null', JSON.stringify(data).replace(/</g, '\\u003c'));
  writeFileSync(join(dir, PAGE), html);
  // a copy per run, so each step on the timeline can open its own report
  if (rid) { writeFileSync(join(dir, `report-${rid}.html`), html); prune(dir); }
  // the page and its data are for this computer; CHANGES.md is for the team
  ignore(root, [PAGE, DATA, 'screens/', 'report-*.html', 'timeline.html', 'decisions.json', 'moments.json']);
  if (applied && fixed.length) logChange(root, data);
  return { page: join(DIR, PAGE), url: pathToFileURL(join(dir, PAGE)).href, counts: data.counts };
}

// keep the last 20 run reports and their screenshots
function prune(dir) {
  let snaps = []; try { snaps = readdirSync(dir).filter((f) => /^report-.+\.html$/.test(f)).sort(); } catch {}
  for (const f of snaps.slice(0, Math.max(0, snaps.length - 20))) {
    const rid = f.slice(7, -5); try { unlinkSync(join(dir, f)); } catch {}
    try { for (const img of readdirSync(join(dir, 'screens'))) if (img.startsWith(rid + '-')) unlinkSync(join(dir, 'screens', img)); } catch {}
  }
}
export const newRun = () => new Date().toISOString().replace(/[:.]/g, '-');

// .picker/.gitignore: Picker's local files (the page, screenshots, undo copies) stay out of git; STYLE.md and CHANGES.md go in
export function ignore(root, lines) {
  const gi = join(root, DIR, '.gitignore'); let t = ''; try { t = readFileSync(gi, 'utf8'); } catch {}
  const add = lines.filter((l) => !t.split(/\r?\n/).includes(l));
  if (add.length) { mkdirSync(join(root, DIR), { recursive: true }); writeFileSync(gi, t + (t && !t.endsWith('\n') ? '\n' : '') + add.join('\n') + '\n'); }
}

const NAMES = { unify_icons: 'Icons unified', unify_tokens: 'Colours and tokens unified', fix_style: 'Fixed to the project style' };
// CHANGES.md is for the team: every writer goes through here, so the file always starts with its title
export function appendChange(root, text) {
  const f = join(root, DIR, LOG), L = langOf(root);
  try { mkdirSync(join(root, DIR), { recursive: true }); appendFileSync(f, (existsSync(f) ? '' : `${t(L, 'changes.title')}\n\n${t(L, 'changes.intro')}\n`) + text); } catch {}
}
function logChange(root, d) {
  const f = join(root, DIR, LOG);
  const L = langOf(root);
  const when = d.at.slice(0, 16).replace('T', ' ') + ' UTC';
  const lines = d.fixed.slice(0, 30).map((c) => `- ${c.file}:${c.line} ${c.from} → ${c.to}`);
  if (d.fixed.length > 30) lines.push(`- ${t(L, 'changes.more', d.fixed.length - 30)}`);
  const n = d.counts;
  appendChange(root, `\n## ${when} · ${t(L, 'tool.' + d.tool)}\n${t(L, 'changes.counts', n)}\n\n${lines.join('\n')}\n`);
}

// `npx -y @lineandstone/icons-mcp report`: open the latest page in the default browser
export function openReport(root, page = PAGE, url = null) {
  const f = join(root, DIR, page);
  if (!existsSync(f)) return false;
  if (url) return openUrl(url);
  return openUrl(f);
}
export function openUrl(f) {
  const cmd = process.platform === 'darwin' ? ['open', [f]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', f]] : ['xdg-open', [f]];
  try { const c = spawn(cmd[0], cmd[1], { stdio: 'ignore', detached: true }); c.on('error', () => {}); c.unref(); } catch { return false; } // no opener (a server, a container): the address is printed instead
  return true;
}

// the one line the assistant says, with the link
export const line = (r) => r ? `Before/after: ${r.url}` : null;
