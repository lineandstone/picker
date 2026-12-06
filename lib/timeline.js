// The project's timeline (founder 12-06): every piece of work Picker did for this project, one JSON line per event in
// .picker/timeline.jsonl, committed with the project so the team sees the same history. The timeline page reads it.
// Types: style (remembered the project style), learn (style values added or changed), unify (icons or tokens),
// fix (fixed to the style; after_check when a check found the places first), check (a check: places found, or clean),
// undo. Each event: { at, type, tool, places, by_kind: {color, radius, spacing, font, icon}, files: [...], ...extra }.
// For Pro/Team sync only numbers and types leave this computer (toSync): no file names, no values, no code.
import { appendFileSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { ignore } from './report.js';
import { styleOf, forPage, lastMoment } from './share.js';
import { langOf } from './i18n.js';
const HERE = dirname(fileURLToPath(import.meta.url));

const FILE = 'timeline.jsonl';
const kinds = (xs) => { const o = {}; for (const x of xs) o[x.kind] = (o[x.kind] || 0) + (x.places || 1); return o; };
const files = (xs) => [...new Set(xs.map((x) => x.file).filter(Boolean))].sort();

export function read(root) {
  try { return readFileSync(join(resolve(root), '.picker', FILE), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)); } catch { return []; }
}

export function log(root, type, ev = {}) {
  const dir = join(resolve(root), '.picker'); mkdirSync(dir, { recursive: true });
  const e = { at: new Date().toISOString(), type, ...ev };
  appendFileSync(join(dir, FILE), JSON.stringify(e) + '\n');
  try { ignore(root, ['timeline.html']); writePage(root); } catch {}
  return e;
}

// .picker/timeline.html: the page, rebuilt after every event (local, not in git)
export function writePage(root) {
  let page; try { page = readFileSync(join(HERE, 'timeline-page.html'), 'utf8'); } catch { return null; }
  const f = join(resolve(root), '.picker', 'timeline.html');
  // the share card's data: the project's own style, the latest moment, and the latest run's numbers and first screen
  let proj = {}; try { const rep = JSON.parse(readFileSync(join(resolve(root), '.picker', 'report.json'), 'utf8')); proj = { variety: rep.variety || null, screens: (rep.screens || []).slice(0, 1) }; } catch {}
  try { proj = { ...proj, style: forPage(styleOf(root), 'fonts'), moment: lastMoment(root) }; } catch {}
  writeFileSync(f, page.replace('/*PICKER_TIMELINE*/null', JSON.stringify({ events: read(root), lang: langOf(root), ...proj }).replace(/</g, '\\u003c')));
  return pathToFileURL(f).href;
}

// from a report ({ fixed, kept, review }) of a fix or unify; link: that run's report page
export function logRun(root, tool, report, link = null) {
  if (!report) return null;
  const type = tool === 'check_ui' ? 'check' : tool === 'fix_style' ? 'fix' : 'unify';
  const done = type === 'check' ? report.review : report.fixed;
  // a fix right after a check: the automatic check found these places, the fix closed them
  const last = read(root).filter((e) => e.type === 'check').pop();
  const afterCheck = type === 'fix' && last && !last.ok && Date.now() - Date.parse(last.at) < 6 * 3600e3;
  return log(root, type, {
    tool, places: done.length, by_kind: kinds(done), files: files(done),
    ...(type !== 'check' ? { kept: (report.kept || []).reduce((n, k) => n + (k.places || 1), 0), left: (report.review || []).length } : {}),
    ...(tool === 'unify_icons' ? { planned: true } : {}), ...(afterCheck ? { after_check: true } : {}), ...(link ? { report: link } : {}),
  });
}

// a check from check_ui or the end-of-task hook
export function logCheck(root, { ok, issues = [], tool = 'check_ui', auto = false }) {
  return log(root, 'check', ok ? { tool, ok: true, places: 0, ...(auto ? { auto } : {}) } : { tool, places: issues.length, by_kind: kinds(issues.map((i) => ({ kind: i.icon ? 'icon' : i.kind, file: i.file }))), files: files(issues), ...(auto ? { auto } : {}) });
}

// the project style: first time "style", later changes "learn" with what was added or changed
export function logStyle(root, before, after) {
  const A = (s) => (s && s.assets) || [], key = (a) => `${a.asset_type}:${a.name || a.purpose || a.component || ''}:${a.mode || ''}`;
  if (!before) return log(root, 'style', { places: A(after).length, by_kind: kinds(A(after).map((a) => ({ kind: a.asset_type }))) });
  const old = new Map(A(before).map((a) => [key(a), JSON.stringify(a)])), changed = A(after).filter((a) => old.get(key(a)) !== JSON.stringify(a));
  if (!changed.length) return null;
  return log(root, 'learn', { places: changed.length, by_kind: kinds(changed.map((a) => ({ kind: a.asset_type }))) });
}

// Pro / Team: the same events with numbers and types only
export const toSync = (events) => events.map((e) => ({ at: e.at, type: e.type, places: e.places || 0, by_kind: e.by_kind || {}, files: (e.files || []).length, ...(e.kept != null ? { kept: e.kept } : {}), ...(e.left != null ? { left: e.left } : {}), ...(e.ok ? { ok: true } : {}), ...(e.after_check ? { after_check: true } : {}), ...(e.auto ? { auto: true } : {}) }));
