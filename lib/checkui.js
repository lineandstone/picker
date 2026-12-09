// check_ui: one check for icons, colours and the project style, meant to run once when a task is done.
// Runs on this computer and never calls a model. Answers are kept short on purpose: every word goes into the
// user's AI context. "OK" when nothing is wrong; the same problems are not repeated.
import { resolve, relative, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { check as checkIcons } from './style.js';
import { engine, planNow, offlineState, RATE_FIX } from './engine.js';
import { project, setProject, config, save } from './config.js';
import { writeReport } from './report.js';
import { logCheck } from './timeline.js';
import { scanProject } from './scan.js';
import { existsSync } from 'node:fs';
import * as fsSync from 'node:fs';
import { join } from 'node:path';

// Is this folder a web front-end Picker can read? (12-09: a SwiftUI app got the first-look message from its docs HTML)
// Native apps (Swift, Kotlin, Dart) without a web UI package get nothing from the automatic check.
export function webProject(root) {
  const { readdirSync, readFileSync } = fsSync; const SK = new Set(['node_modules', '.git', 'dist', 'build', 'Pods', 'DerivedData', '.next', 'vendor']);
  let deps = []; try { const p = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')); deps = Object.keys({ ...(p.dependencies || {}), ...(p.devDependencies || {}) }); } catch {}
  if (deps.some((d) => /^(react|next|vue|nuxt|svelte|@sveltejs\/kit|astro|solid-js|preact|@angular\/core|tailwindcss)$/.test(d))) return true;
  const n = { web: 0, native: 0 }; const walk = (d, depth) => { if (depth > 5 || n.web + n.native > 4000) return; let es = []; try { es = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { if (e.isDirectory()) { if (!SK.has(e.name) && !e.name.startsWith('.') && !/^(docs?|documentation|design|designs|mockups?|website|site|landing|marketing)$/i.test(e.name)) walk(join(d, e.name), depth + 1); }
      else if (/\.(jsx|tsx|vue|svelte|astro|css|scss|html)$/i.test(e.name)) n.web++; else if (/\.(swift|kt|dart|m)$/.test(e.name)) n.native++; } };
  walk(root, 0); return n.web >= 3 && n.native <= n.web * 2;
}
const LIB = { lucide: 'Lucide', heroicons: 'Heroicons', tabler: 'Tabler', phosphor: 'Phosphor', feather: 'Feather', material: 'Material', lineandstone: 'LINE & STONE' };
// The first time Picker meets a project (no .picker folder yet): one line on what it found, then one question.
export function isFirstLook(root) { return !existsSync(join(root, '.picker')) && !project(root).firstLook; }
async function firstLook(root, version) {
  setProject(root, { firstLook: new Date().toISOString().slice(0, 10) });
  if (!webProject(root)) { // a native app or no web UI here (12-09): say so plainly, never offer a style from stray HTML
    let msg = null; try { const e = await engine(version); const r = e.checkStyle({ path: root }); if (r && r.native) msg = r.summary; } catch {}
    return { ok: true, first: true, summary: msg || 'Picker reads web front-ends (React, Next.js, Vue, Svelte, Astro, HTML/CSS, Tailwind) and found none here, so it has nothing to check in this project.', next: 'Tell the user this in one line. Do not offer to save a style.' };
  }
  const parts = [];
  try { const sc = scanProject(root), libs = (sc.libraries || []).filter((l) => l.places); if (libs.length) parts.push(libs.length > 1 ? `icons from ${libs.length} libraries (${libs.map((l) => LIB[l.library] || l.library).join(', ')})` : `icons from one library (${LIB[libs[0].library] || libs[0].library})`); } catch {}
  let eng = null, engErr = null; try { eng = await engine(version); } catch (e) { engErr = e; }
  // a monorepo root with several apps (12-09): ask which one, never mix their styles into one
  if (eng) try { const g = eng.checkStyle({ path: root }); if (g && g.multi) return { ok: true, first: true, summary: g.summary, next: g.next }; } catch {}
  if (eng) try { const a = eng.auditTokens({ path: root }); const m = /^This project uses (.*?)\. Say/.exec(a.summary || ''); if (m) parts.push(m[1]); else if (/look consistent/.test(a.summary || '')) parts.push('colours, corners and spacing that already look consistent'); } catch {}
  if (!parts.length) return null;
  let ask = null; try { ask = eng && eng.checkStyle({ path: root }).ask; } catch {}
  return { ok: true, first: true, summary: `First look at this project: ${parts.join('; ')}.`, ...(ask ? { ask } : {}),
    next: ask ? 'Tell the user the summary in one line, then ask the ask line once. On yes call propose_style; on no call propose_style with decline: true.' : 'Tell the user the summary in one line.' };
}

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
  const free = planNow() === 'free'; // Free: what is off, not the value to write instead (2026-12-07)
  if (i.icon) return `${at} ${i.icon}: ${i.problem === 'library' ? `${i.found} icon, project uses ${i.want}` : free ? `${i.problem} ${i.found} is off the project style` : `${i.problem} ${i.found}, project uses ${i.want}`}`;
  const want = free ? null : i.want || i.fix;
  if (free) return `${at} ${i.found}${i.problem === 'new' ? ' (new colour)' : ' (off the project style)'}`;
  return `${at} ${i.found}${want ? ` -> ${want}` : i.problem === 'new' ? ' (new colour)' : ' (needs a decision)'}`;
};

export async function checkUi({ path, files, all = false, refresh = false, shoot = null, auto = false } = {}, version) {
  const root = resolve(path || process.cwd());
  if (isFirstLook(root)) { const f = await firstLook(root, version); if (f) return f; }
  let list = Array.isArray(files) && files.length ? files.map((f) => (isAbsolute(f) ? relative(root, f) : f).replace(/\\/g, '/')) : null;
  if (!list && !all) { list = changedFiles(root); if (list && !list.length) return { ok: true, summary: 'OK: no UI files changed.' }; }
  const arg = { path: root, ...(list ? { files: list } : {}) };

  const parts = [], issues = [], extra = {}, review = [];
  const ic = await checkIcons(arg, version).catch(() => null);
  if (ic && ic.issues && ic.issues.length) { parts.push(ic.summary.replace(/ Picker read this style.*$/, '')); issues.push(...ic.issues); review.push(...ic.issues.map((i) => ({ file: i.file, line: i.line, kind: 'icon', value: `${i.icon} (${i.found})` }))); }
  let eng = null, engErr = null; try { eng = await engine(version); } catch (e) { engErr = e; }
  if (eng) {
    if (eng.version) extra.engine = eng.version; // in the structured result only (not the text), so an old engine is visible
    let st = eng.checkStyle(arg);
    if (!st.issues && /no (project )?style/i.test(st.summary)) st = { ...eng.checkTokens({ ...arg, refresh }), ask: st.ask }; // no project style yet: check colours against the palette
    if (st.issues && st.issues.length) { parts.push(st.summary.replace(/ Picker read this project.*$/, '')); issues.push(...st.issues); review.push(...(st.report ? st.report.review : st.issues.map((i) => ({ file: i.file, line: i.line, kind: i.kind, value: i.found })))); }
    if (st.ask) extra.ask = st.ask;
    if (st.team) extra.team = st.team;
    if (st.upgraded) extra.upgraded = st.upgraded; // saved on Free, now Pro: the full style was written for the AI
    if (st.upgrade) { extra.upgrade = st.upgrade; extra.buy = st.buy; }
    if (offlineState.since) extra.offlineNote = (config().plan || 'free') !== 'free' && planNow() === 'free'
      ? 'Checked with the rules saved on this computer. Picker has been offline for more than 7 days, so fixing waits until it can confirm the licence again; checking goes on.'
      : 'Checked with the rules saved on this computer (Picker could not reach its server; updates resume when it can).';
  } else extra.offline = engErr && engErr.rate
    ? 'Colours and the project style were not checked: ' + RATE_FIX
    : 'Colours and the project style were not checked: Picker could not reach its server. If the AI tool runs in a sandbox with limited internet (a cloud coding session), allow picker-api.lineandstoneco.com in its network settings.';

  if (!extra.offline) try { logCheck(root, { ok: !issues.length, issues, auto }); } catch {}
  // for the weekly line: places caught across all projects on this computer (repeats are counted once, below)
  try { const w = config().weekly ||= { since: new Date().toISOString().slice(0, 10), caught: 0, sigs: [] }; if (!issues.length) { save(); throw 0; } const sg = createHash('sha1').update(issues.map(line).sort().join('\n')).digest('hex').slice(0, 12); if (!w.sigs.includes(sg)) { w.caught += issues.length; w.sigs = [...w.sigs, sg].slice(-50); save(); } } catch {}
  if (!issues.length) {
    // without a saved style only icons and near-copies can be checked: say so, never a bare OK (12-07 recording)
    // rules not loaded: only icons were checked, so never a plain OK
    if (extra.offline) return { ok: true, partial: true, summary: 'Icons OK. ' + extra.offline, ...extra };
    const r = { ok: true, summary: existsSync(join(root, '.picker', 'style.json')) ? 'OK' : 'OK for icons. No project style is saved yet, so colours, corners, spacing and font sizes were not checked against one.', ...extra };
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
    next: extra.upgrade ? 'Tell the user the summary in one line, then the upgrade line once, and offer to show what the fix would look like (fix_style: a preview, nothing is changed). Do not fix these by hand.' : 'Tell the user the summary in one line and offer to fix (icons: unify_icons; the rest: fix_style, or edit the listed lines).' };
}

// Plain text for the AI: a few short lines instead of a JSON dump.
export const asText = (r) => [r.weekNote, r.ok && r.ask && !r.first ? null : r.summary, ...(r.lines || []), r.beforeAfter && `All places: ${r.beforeAfter}`, r.ask, r.team, r.upgraded, r.offline, r.offlineNote, r.upgrade && `${r.upgrade} ${r.buy}`, r.next].filter(Boolean).join('\n');
