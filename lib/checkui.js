// check_ui: one check for icons, colours and the project style, meant to run once when a task is done.
// Runs on this computer and never calls a model. Answers are kept short on purpose: every word goes into the
// user's AI context. "OK" when nothing is wrong; the same problems are not repeated.
import { resolve, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { check as checkIcons } from './style.js';
import { engine } from './engine.js';
import { project, setProject, config } from './config.js';
import { writeReport } from './report.js';
import { logCheck } from './timeline.js';

const UI = /\.(jsx?|tsx?|vue|svelte|astro|html?|css|scss|sass|less|mdx)$/i;
const MAX_LINES = 6;

// Files changed since the last commit, plus new files. null when the project has no Git.
export function changedFiles(root) {
  try {
    const run = (args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean);
    let tracked; try { tracked = run(['diff', '--name-only', 'HEAD']); } catch { tracked = run(['diff', '--name-only']); }
    return [...new Set([...tracked, ...run(['ls-files', '--others', '--exclude-standard'])])].filter((f) => UI.test(f));
  } catch { return null; }
}

const line = (i) => {
  const at = `${i.file}:${i.line ?? '?'}`;
  if (i.icon) return `${at} ${i.icon}: ${i.problem === 'library' ? `${i.found} icon, project uses ${i.want}` : `${i.problem} ${i.found}, project uses ${i.want}`}`;
  const want = i.want || i.fix;
  return `${at} ${i.found}${want ? ` -> ${want}` : i.problem === 'new' ? ' (new colour)' : ' (needs a decision)'}`;
};

export async function checkUi({ path, files, all = false, refresh = false, shoot = null, auto = false } = {}, version) {
  const root = resolve(path || process.cwd());
  let list = Array.isArray(files) && files.length ? files.map((f) => (isAbsolute(f) ? relative(root, f) : f).replace(/\\/g, '/')) : null;
  if (!list && !all) { list = changedFiles(root); if (list && !list.length) return { ok: true, summary: 'OK: no UI files changed.' }; }
  const arg = { path: root, ...(list ? { files: list } : {}) };

  const parts = [], issues = [], extra = {}, review = [];
  const ic = await checkIcons(arg, version).catch(() => null);
  if (ic && ic.issues && ic.issues.length) { parts.push(ic.summary.replace(/ Picker read this style.*$/, '')); issues.push(...ic.issues); review.push(...ic.issues.map((i) => ({ file: i.file, line: i.line, kind: 'icon', value: `${i.icon} (${i.found})` }))); }
  let eng = null; try { eng = await engine(version); } catch {}
  if (eng) {
    if (eng.version) extra.engine = eng.version; // in the structured result only (not the text), so an old engine is visible
    let st = eng.checkStyle(arg);
    if (!st.issues && /no (project )?style/i.test(st.summary)) st = { ...eng.checkTokens({ ...arg, refresh }), ask: st.ask }; // no project style yet: check colours against the palette
    if (st.issues && st.issues.length) { parts.push(st.summary.replace(/ Picker read this project.*$/, '')); issues.push(...st.issues); review.push(...(st.report ? st.report.review : st.issues.map((i) => ({ file: i.file, line: i.line, kind: i.kind, value: i.found })))); }
    if (st.ask) extra.ask = st.ask;
    if (st.team) extra.team = st.team;
    if (st.upgrade) { extra.upgrade = st.upgrade; extra.buy = st.buy; }
  } else extra.offline = 'Colours and the project style were not checked: Picker could not reach its server. If the AI tool runs in a sandbox with limited internet (a cloud coding session), allow picker-api.lineandstoneco.com in its network settings.';

  if (!extra.offline) try { logCheck(root, { ok: !issues.length, issues, auto }); } catch {}
  if (!issues.length) {
    const r = { ok: true, summary: 'OK', ...extra };
    if (extra.ask) r.next = 'Ask the user the ask line once. On yes call propose_style; on no call propose_style with decline: true.';
    if (extra.team) r.next = (r.next ? r.next + ' ' : '') + 'Mention the team line once.';
    return r;
  }
  // Same problems as last time: one line, no list (the user has already been told)
  const sig = createHash('sha1').update(issues.map(line).sort().join('\n')).digest('hex').slice(0, 12);
  if (project(root).lastCheck === sig) return { ok: false, summary: `Same ${issues.length} problem${issues.length > 1 ? 's' : ''} as before; nothing new.`, repeat: true };
  setProject(root, { lastCheck: sig });
  const lines = issues.slice(0, MAX_LINES).map(line);
  if (issues.length > MAX_LINES) lines.push(`... and ${issues.length - MAX_LINES} more`);
  const screens = shoot ? await shoot(review).catch(() => []) : [];
  const w = writeReport(root, { tool: 'check_ui', report: { fixed: [], kept: [], review }, plan: config().plan || 'free', applied: true, screens });
  if (w) { lines.length = Math.min(lines.length, 3); if (issues.length > 3) lines.push(`... and ${issues.length - 3} more`); extra.beforeAfter = w.url; }
  return { ok: false, summary: parts.join(' '), lines, ...extra,
    next: extra.upgrade ? 'Tell the user the summary in one line, then the upgrade line once. Do not fix these by hand.' : 'Tell the user the summary in one line and offer to fix (icons: unify_icons; the rest: fix_style, or edit the listed lines).' };
}

// Plain text for the AI: a few short lines instead of a JSON dump.
export const asText = (r) => [r.ok && r.ask ? null : r.summary, ...(r.lines || []), r.beforeAfter && `All places: ${r.beforeAfter}`, r.ask, r.team, r.offline, r.upgrade && `${r.upgrade} ${r.buy}`, r.next].filter(Boolean).join('\n');
