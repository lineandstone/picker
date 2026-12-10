// LINE & STONE icon catalogue: search, get one icon, categories, unlock from the buyer's own download.
// Same tool behaviour as Icon Picker 0.3.x so existing users see no change. Local only.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { locate } from './locate.js';
import { toLineAndStone, LIBNAME, PRODUCTS } from './names.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (f) => JSON.parse(readFileSync(join(HERE, '..', 'data', f), 'utf8'));
export const INDEX = read('index.json');
const FREE = read('free.json');
const SITE = 'https://lineandstoneco.com';
const UTM = 'utm_source=mcp&utm_medium=tool&utm_campaign=picker';
const WEIGHTS = ['1', '1.25', '1.5'];
const CREDIT = 'Icons by LINE & STONE - lineandstoneco.com';
const CATS = Object.fromEntries(INDEX.categories.map((c) => [c.id, c.name]));
const ICONS = INDEX.icons.slice();
const BY = new Map(ICONS.map((i) => [i.n, i]));
export const freeCount = Object.keys(FREE).length;

let LOC = null;
const OWNED = new Map();
const cap = (w) => w[0].toUpperCase() + w.slice(1);
export function load() {
  if (LOC) return LOC;
  LOC = locate(process.env.LS_ICONS_DIR);
  if (LOC.source) for (const [n, cat] of LOC.source.owned) {
    OWNED.set(n, cat);
    if (!BY.has(n)) { const i = { n, t: n.split('-').map(cap).join(' '), c: cat, k: [], comp: 'Ls' + n.split('-').map(cap).join(''), f: false }; ICONS.push(i); BY.set(n, i); }
  }
  return LOC;
}
export const hasIcon = (n) => BY.has(n);
export const ownsFullSet = () => !!load().source;
const HOW = 'Put your LINE & STONE download (the .zip or the unzipped folder) in Downloads, then ask again. Or run `npx -y @lineandstone/icons-mcp setup` once.';
export function unlockInfo() {
  const L = load();
  if (L.source) return { unlocked: true, icons: OWNED.size, from: L.source.path, kind: L.source.kind, ...(L.envBad ? { warning: `LS_ICONS_DIR (${process.env.LS_ICONS_DIR}) has no icons; using the download found in ${L.source.path} instead.` } : {}) };
  return { unlocked: false, lookedIn: L.dirs, ...(L.envBad ? { problem: `LS_ICONS_DIR is set to ${process.env.LS_ICONS_DIR}, but there is no svg/1px folder or LINE & STONE .zip there.` } : {}), howToUnlock: HOW };
}
const status = (i) => (i.f ? 'free' : OWNED.has(i.n) ? 'licensed' : 'locked');

function componentPkg(cwd = process.cwd()) {
  try {
    const p = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf8'));
    const deps = { ...p.dependencies, ...p.devDependencies };
    if (deps['@lineandstone/icons-react']) return 'react';
    if (deps['@lineandstone/icons-vue']) return 'vue';
  } catch {}
  return null;
}

// ---------- search ----------
const STOP = new Set(['a', 'an', 'the', 'for', 'of', 'to', 'in', 'on', 'and', 'or', 'with', 'icon', 'icons', 'button', 'my', 'our', 'that', 'this', 'add', 'use', 'show']);
const stem = (w) => w.replace(/(ing|ers|er|es|ed|s)$/, '') || w;
const toks = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
function score(i, q, qt) {
  if (i.n === q.replace(/\s+/g, '-')) return 1000;
  const name = toks(i.n), title = toks(i.t), kws = i.k.map((k) => k.toLowerCase());
  const all = new Set([...name, ...title, ...kws.flatMap(toks)].map(stem));
  let s = 0;
  if (kws.includes(q)) s += 60;
  if (i.t.toLowerCase() === q) s += 80;
  for (const t of qt) {
    const st = stem(t);
    if (name.includes(t)) s += 12; else if (name.map(stem).includes(st)) s += 10;
    if (title.map(stem).includes(st)) s += 6;
    if (all.has(st)) s += 6; else if ([...all].some((w) => w.length > 3 && (w.startsWith(st) || st.startsWith(w)))) s += 2;
    if (toks(CATS[i.c] || i.c).includes(t)) s += 1;
  }
  if (qt.length > 1 && qt.every((t) => all.has(stem(t)))) s += 15;
  return s;
}
export function search({ query = '', category, limit = 10 } = {}) {
  load();
  const q = String(query).toLowerCase().trim();
  const qt = toks(q).filter((t) => !STOP.has(t));
  const lim = Math.max(1, Math.min(50, Number(limit) || 10));
  let pool = ICONS;
  if (category) { const c = String(category).toLowerCase(); pool = pool.filter((i) => i.c === c || (CATS[i.c] || '').toLowerCase() === c); }
  const al = q ? toLineAndStone(String(query).trim().replace(/\s+/g, '-'), null, hasIcon) : null;
  const res = (qt.length ? pool.map((i) => [score(i, q, qt) + (al && al.to === i.n ? 500 : 0), i]).filter((x) => x[0] > 0) : pool.map((i) => [0, i]))
    .sort((a, b) => b[0] - a[0] || (status(a[1]) === 'locked') - (status(b[1]) === 'locked') || a[1].n.localeCompare(b[1].n))
    .slice(0, lim);
  return { query, count: res.length,
    note: LOC.source ? `Full set unlocked from ${LOC.source.path}.` : 'Free icons can be inserted now. "locked" icons are part of the paid LINE & STONE set; prefer a free icon, or tell the user how to unlock (see get_icon).',
    results: res.map(([, i]) => ({ name: i.n, title: i.t, category: CATS[i.c] || i.c, keywords: i.k.slice(0, 8), status: status(i), component: i.comp })) };
}

// ---------- one icon ----------
function readSvg(i, w) {
  if (i.f && FREE[i.n]) return FREE[i.n][w];
  if (!OWNED.has(i.n)) return null;
  try { return (LOC.source.read(i.n, w) || '').trim() || null; } catch { return null; }
}
const sized = (svg, size) => svg.replace(/<svg\b([^>]*)>/, (m, a) => '<svg' + a.replace(/\s(width|height)="[^"]*"/g, '') + ` width="${size}" height="${size}">`);
export function getIcon({ name, strokeWidth = 1, format, size = 24 } = {}) {
  load();
  const n = String(name || '').trim().toLowerCase().replace(/\s+/g, '-');
  const i = BY.get(n);
  if (!i) return { error: `No icon named "${name}".`, suggestions: search({ query: name, limit: 5 }).results.map((r) => r.name), hint: 'Use search_icons to find the right name.' };
  const w = String(strokeWidth === 'auto' ? 1 : strokeWidth);
  if (!WEIGHTS.includes(w)) return { error: 'strokeWidth must be 1, 1.25 or 1.5.' };
  const st = status(i);
  if (st === 'locked') return { name: i.n, title: i.t, status: 'locked', message: `"${i.t}" is part of the LINE & STONE paid set, so it can't be inserted yet. Do not draw a substitute; use a free icon or ask the user.`, preview: `${SITE}/icons/${i.c}/${i.n}/?${UTM}`, buy: `${SITE}/pricing/?${UTM}`, unlock: unlockInfo() };
  const comp = format === 'react' || format === 'vue' ? format : format === 'svg' ? null : componentPkg();
  const out = { name: i.n, title: i.t, category: CATS[i.c] || i.c, status: st, strokeWidth: Number(w) };
  if (comp) {
    out.format = comp;
    out.import = `import { ${i.comp} } from '@lineandstone/icons-${comp}'`;
    out.usage = comp === 'react' ? `<${i.comp} size={${size}} strokeWidth={${w}} />` : `<${i.comp} :size="${size}" :stroke-width="${w}" />`;
    out.note = 'Requires the LINE & STONE Team / Dev package installed in this project. For an icon-only button, add an aria-label.';
  } else {
    const svg = readSvg(i, w);
    if (!svg) return { error: `Could not read "${i.n}" from ${LOC.source ? LOC.source.path : 'the download'}. The file may have been moved; ask again after putting the download back in Downloads.` };
    out.format = 'svg'; out.svg = sized(svg, size);
    out.note = 'Inline as-is; color follows currentColor. Keep one stroke weight per screen. For an icon-only button, add an aria-label.';
  }
  if (st === 'free') {
    const cc = i.c === 'essentials';
    out.license = cc ? 'CC-BY-4.0' : 'LINE & STONE Free License 1.0';
    out.credit = `Free icon (${cc ? 'CC BY 4.0, https://creativecommons.org/licenses/by/4.0/' : 'LINE & STONE Free License 1.0: no redistribution as icons, no logos, no AI training; ' + SITE + '/license/#free-license'}). Credit it in your README or credits: "${CREDIT}".`;
  }
  return out;
}

// Switching only some icons leaves two icon styles side by side (seen 12-10 on a real admin template: 5 of 20 sidebar
// icons switched). So when not every icon can switch, the AI asks the user to choose all-or-nothing first.
function offerLine(ok, locked, none, total) {
  const p = PRODUCTS.iconPack || {}, tag = (u) => u.replace(/(#|$)/, (m) => `${u.includes('?') ? '&' : '?'}${UTM}${m}`);
  const what = `The full ${p.name || 'LINE & STONE icon pack'}${p.price ? ` (${p.price}${p.terms ? `, ${p.terms}` : ''})` : ''}`;
  return `Free LINE & STONE icons cover ${ok} of ${total} icons here. ${what} covers ${ok + locked}${none ? `; ${none} still ${none === 1 ? 'has' : 'have'} no LINE & STONE match` : ''}: ${tag(p.url || `${SITE}/pricing/`)}`;
}
function mixCheck(out, lib) {
  const ok = out.filter((x) => x.to && x.status !== 'locked').length, locked = out.filter((x) => x.to && x.status === 'locked').length, none = out.filter((x) => !x.to);
  if (ok === out.length) return { next: 'Every icon has a LINE & STONE match: replace them all (export_icons for the platform, or get_icon for one).' };
  const from = lib && lib !== 'auto' ? lib : 'the current library';
  return {
    decision: { canSwitchNow: ok, needFullSet: locked, noMatch: none.map((x) => x.from), total: out.length },
    ask: `Only ${ok} of ${out.length} icons can switch to LINE & STONE now${locked ? `; ${locked} more ${locked === 1 ? 'is' : 'are'} in the full LINE & STONE set` : ''}${none.length ? `; ${none.length} ${none.length === 1 ? 'has' : 'have'} no LINE & STONE match (${none.slice(0, 6).map((x) => x.from).join(', ')}${none.length > 6 ? ' …' : ''})` : ''}. Switching only some would mix two icon styles. Keep ${from} everywhere${locked && !none.length ? ', or switch everything with the full set (lineandstoneco.com/icons/)' : ''}?`,
    ...(locked ? { offer: offerLine(ok, locked, none.length, out.length) } : {}),
    next: 'Do not switch any icon yet. Ask the user the ask line once (with the offer line, if there is one, word for word). If they keep the current library, change nothing and set the spec\'s icon library to it (save_style with icons.library). Switch icons only when every icon in view can switch, or when the user says mixing is fine.',
  };
}

// ---------- map_icons (other libraries -> LINE & STONE, offline) ----------
export function mapIcons({ names = [], library } = {}) {
  load();
  const list = (Array.isArray(names) ? names : String(names).split(/[,\n]/)).map((x) => String(x).trim()).filter(Boolean).slice(0, 300);
  const out = list.map((from) => {
    const a = toLineAndStone(from, library, hasIcon);
    if (!a.to) return { from, to: null, match: 'none', suggestions: search({ query: a.name.replace(/-/g, ' '), limit: 3 }).results.map((r) => r.name),
      note: 'No LINE & STONE equivalent in the name table. Pick a suggestion only if it means the same thing; otherwise keep the original icon and tell the user.' };
    const i = BY.get(a.to);
    return { from, to: a.to, match: a.match, title: i.t, status: status(i), component: i.comp, ...(a.match === 'close' ? { note: 'Nearest LINE & STONE symbol; looks a little different from the original.' } : {}) };
  });
  const n = (k) => out.filter((x) => x.match === k).length;
  return { library: LIBNAME[String(library || '').toLowerCase()] || library || 'auto', summary: { total: out.length, exact: n('exact'), close: n('close'), none: n('none'), locked: out.filter((x) => x.status === 'locked').length },
    ...mixCheck(out, LIBNAME[String(library || '').toLowerCase()] || library), results: out };
}

export function listCategories() {
  load();
  return { version: INDEX.version, unlock: unlockInfo(), categories: INDEX.categories.map((c) => ({ id: c.id, name: c.name, count: c.count, usable: ICONS.filter((i) => i.c === c.id && status(i) !== 'locked').length })) };
}
