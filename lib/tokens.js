// Design tokens (colour, radius, spacing): finds values that are almost the same but not quite, and values
// that are not in the chosen token set, then unifies them. Runs ON THIS COMPUTER only: no colour value or code
// is sent anywhere. Data is generic "assets" ({ asset_type, name, value }) so later asset types fit the same shape.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, extname, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { project, setProject } from './config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SCRIPT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs']);
const EXT = new Set([...SCRIPT, '.vue', '.svelte', '.astro', '.mdx', '.css', '.scss', '.sass', '.less', '.html', '.htm']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', 'out', 'coverage', '.turbo', '.svelte-kit', '.vercel', '.output', 'vendor', '.cache', '.parcel-cache', 'storybook-static']);
const MAX_FILES = 5000, MAX_BYTES = 1_000_000;

export const SETS = ['lineandstone'];
export function tokenSet(id = 'lineandstone') {
  const f = join(HERE, '..', 'data', 'tokens', `${id}.json`);
  if (!existsSync(f)) throw new Error(`Unknown token set "${id}". Available: ${SETS.join(', ')}.`);
  return JSON.parse(readFileSync(f, 'utf8'));
}

// ---------- colour maths ----------
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
export function parseColor(raw) {
  let m = raw.match(/^#([0-9a-f]{3,8})$/i);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16), a: h.length === 8 ? +(parseInt(h.slice(6), 16) / 255).toFixed(3) : 1 };
  }
  m = raw.match(/^(rgba?|hsla?)\(\s*([^)]*)\)$/i);
  if (!m || /var\(|calc\(/.test(m[2])) return null;
  const parts = m[2].split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) return null;
  const num = (s, scale) => (s.endsWith('%') ? (parseFloat(s) / 100) * scale : parseFloat(s));
  const a = parts[3] != null ? clamp(num(parts[3], 1), 0, 1) : 1;
  if (parts.slice(0, 3).some((p) => isNaN(parseFloat(p)))) return null;
  if (m[1].toLowerCase().startsWith('rgb')) return { r: Math.round(num(parts[0], 255)), g: Math.round(num(parts[1], 255)), b: Math.round(num(parts[2], 255)), a };
  const h = ((parseFloat(parts[0]) % 360) + 360) % 360, s = num(parts[1], 1), l = num(parts[2], 1);
  const k = (n) => (n + h / 30) % 12, q = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - q * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return { r: f(0), g: f(8), b: f(4), a };
}
export function lab({ r, g, b }) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
export const deltaE = (p, q) => { const a = lab(p), b = lab(q); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
const hex2 = (n) => n.toString(16).padStart(2, '0');
export const key = (c) => `#${hex2(c.r)}${hex2(c.g)}${hex2(c.b)}`;
// Writes `to` (a token colour) in the same notation as the original, keeping the original's transparency.
export function formatLike(raw, to, alpha) {
  const upper = /[A-F]/.test(raw) && !/[a-f]/.test(raw);
  if (/^#/.test(raw)) { let h = key(to) + (alpha < 1 ? hex2(Math.round(alpha * 255)) : ''); return upper ? h.toUpperCase() : h; }
  return alpha < 1 ? `rgba(${to.r}, ${to.g}, ${to.b}, ${alpha})` : `rgb(${to.r}, ${to.g}, ${to.b})`;
}

// ---------- extraction ----------
const nl = (text) => { const a = [0]; for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) a.push(i + 1); return a; };
const lineOf = (starts, idx) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= idx) lo = mid; else hi = mid - 1; } return lo + 1; };
const TW_FONT = { xs: 12, sm: 14, base: 16, lg: 18, xl: 20, '2xl': 24, '3xl': 30, '4xl': 36, '5xl': 48 };
const TW_RADIUS = { none: 0, sm: 2, '': 4, md: 6, lg: 8, xl: 12, '2xl': 16, '3xl': 24, '4xl': 32, full: 9999 };
const TW_CLASS_LINE = /class(Name)?\s*=|\b(cn|clsx|cva|twMerge|classnames)\(|\btw`|@apply/;
const SPACE_PROPS = 'padding|margin|gap|row-gap|column-gap';

// What a colour is used for, from the property or Tailwind prefix just before it: text, surface or border.
// A border colour only moves to a border (or accent) token, so dividers never turn into page backgrounds.
function roleAt(text, at) {
  const before = text.slice(Math.max(0, at - 80), at).split('\n').pop();
  const tw = before.match(/(?:^|[\s"'`])(?:[\w-]+:)*(bg|text|border(?:-[trblxyse])?|divide|ring|outline|fill|stroke|from|via|to|shadow|decoration|placeholder|caret|accent)-\[$/);
  const prop = tw ? tw[1] : (before.match(/([\w-]+)\s*:\s*[^:;{}]*$/) || [])[1] || '';
  const p = prop.toLowerCase();
  if (/border|outline|divide|ring|line|separator|stroke/.test(p)) return 'border';
  if (/^(bg|background)|backgroundcolor|surface|paper|card|panel|^--bg|fill|^from$|^via$|^to$/.test(p)) return 'surface';
  if (/^(text|color)$|foreground|^--fg|text|shadow|placeholder|caret|decoration|ink/.test(p)) return 'text';
  return null;
}

// The CSS selector of the rule a value sits in ('' outside CSS rules, e.g. in JSX style={{ }}).
function selectorAt(text, at) {
  const open = text.lastIndexOf('{', at), close = text.lastIndexOf('}', at);
  if (open <= close) return '';
  const sel = text.slice(Math.max(text.lastIndexOf('}', open), text.lastIndexOf(';', open)) + 1, open).replace(/\/\*[\s\S]*?\*\//g, '').split('*/').pop();
  return /[<>=(]/.test(sel) || /style\s*=\s*$/.test(sel) ? '' : sel;
}
// Class names of the element a value is on: the CSS selector's classes, or the JSX/HTML class attribute.
function classesAt(text, at) {
  const sel = selectorAt(text, at);
  if (sel) return [...sel.matchAll(/\.([\w-]+)/g)].map((m) => m[1]);
  const tag = text.slice(Math.max(0, at - 400), at).match(/<[A-Za-z][\w.]*[^<>]*$/);
  const cls = tag && tag[0].match(/class(?:Name)?\s*=\s*["'{`]([^"'`}]*)/);
  return cls ? cls[1].split(/\s+/).filter((c) => c && !c.includes('[')) : [];
}

// What a colour MEANS, read from the names around it: the custom property it defines (--color-error), the CSS
// selector of its rule (.alert-success), the key it is stored under (danger: '#e11d48'), or the class names on
// the same element. Status colours and a second brand colour are deliberate even when they look "off".
const STATUS = new Set(['danger', 'warning', 'success', 'info']);
export const PURPOSES = ['danger', 'warning', 'success', 'info', 'brand-2', 'brand'];
const PURPOSE_WORDS = [
  ['danger', /danger|error|destructive|delete|critical|invalid|fail|negative|\berr\b/],
  ['warning', /warn|caution|attention/],
  ['success', /success|valid(?!ation)|positive|\bok\b|online|complete/],
  ['info', /\binfo|notice|\bhint|\btip\b/],
  ['brand-2', /secondary|tertiary|brand-?2|accent-?2/],
  ['brand', /primary|brand|accent|\bcta\b|\blink\b/],
];
const wordsPurpose = (str) => { const t = String(str || '').toLowerCase(); for (const [p, re] of PURPOSE_WORDS) if (re.test(t)) return p; return null; };
function purposeAt(text, at, role) {
  // brand words on a rule or element name its background, not its text (white text on .btn-primary is not "brand")
  const ctx = (p) => (p && p.startsWith('brand') && role === 'text' ? null : p);
  const lineStart = text.lastIndexOf('\n', at - 1) + 1, line = text.slice(lineStart, at);
  const own = line.match(/(--[\w-]+|[\w$-]+)\s*[:=]\s*["'`]?[^:;{}]*$/); // --color-error: | danger: '
  if (own) { const p = wordsPurpose(own[1].replace(/^(--)?(colou?r|bg|background|text|fg|border)s?-?/i, '$1')); if (p) return p; }
  // nested theme objects: primary: { DEFAULT: '#..', 600: '#..' } -> the parent key names the purpose
  if (own && /^(DEFAULT|\d+|light|dark|base|main|fg|foreground|hover|active|subtle|muted|strong)$/i.test(own[1])) {
    let depth = 0;
    for (let i = at - 1; i >= 0 && at - i < 2000; i--) {
      const ch = text[i];
      if (ch === '}') depth++;
      else if (ch === '{') { if (depth === 0) { const k = text.slice(Math.max(0, i - 60), i).match(/["']?([\w-]+)["']?\s*:\s*$/); const p = k && wordsPurpose(k[1]); return p || null; } depth--; }
    }
  }
  { const sel = selectorAt(text, at); if (sel) { const p = ctx(wordsPurpose(sel.replace(/:(root|hover|focus|active)\b/g, ''))); if (p) return p; } }
  const cls = text.slice(Math.max(0, at - 300), at).match(/class(?:Name)?\s*=\s*["'{`]([^"'`}]*)[^<]*$/);
  return cls ? ctx(wordsPurpose(cls[1])) : null;
}

// Which theme a colour belongs to: inside a dark media query, under a .dark / [data-theme=dark] selector, or a
// Tailwind dark: class. Light and dark colours are compared only with their own theme.
function modeAt(text, at) {
  const tw = text.slice(Math.max(0, at - 40), at).match(/(?:^|[\s"'`])((?:[\w-]+:)*)[\w-]+-\[$/);
  if (tw && /(^|:)dark:/.test(tw[1])) return 'dark';
  const q = text.lastIndexOf('prefers-color-scheme: dark', at), q2 = text.lastIndexOf('prefers-color-scheme:dark', at), from = Math.max(q, q2);
  if (from >= 0) { let depth = 0; for (let i = text.indexOf('{', from); i >= 0 && i < at; i++) { if (text[i] === '{') depth++; else if (text[i] === '}') depth--; } if (depth > 0) return 'dark'; }
  const open = text.lastIndexOf('{', at), close = text.lastIndexOf('}', at);
  if (open > close) { const sel = text.slice(Math.max(text.lastIndexOf('}', open), text.lastIndexOf(';', open)) + 1, open); if (/(^|[\s,>])\.dark\b|data-theme\s*=\s*["']?dark|\.theme-dark|:root\.dark/.test(sel)) return 'dark'; }
  return 'light';
}
// Which kind of element a value is on (from the CSS selector or class names): the same kind should share one radius.
const COMPONENTS = [['button', /\bbtn|button|\bcta\b|^\s*\.(primary|secondary|danger)\s*$/], ['input', /input|field|select|textarea|search/], ['card', /card|panel|tile|box|section|banner|alert|notice|zone/], ['badge', /badge|tag|chip|pill|label/], ['dialog', /modal|dialog|sheet|popover|drawer|menu|dropdown|toast/], ['image', /avatar|img|image|thumb|photo/]];
function componentAt(text, at) {
  let ctx = selectorAt(text, at);
  const tag = text.slice(Math.max(0, at - 400), at).match(/<([A-Za-z][\w.]*)[^<>]*$/);
  if (tag) ctx += ' ' + tag[1] + ' ' + ((tag[0].match(/class(?:Name)?\s*=\s*["'{`]([^"'`}]*)/) || [])[1] || '');
  const t = ctx.toLowerCase();
  for (const [c, re] of COMPONENTS) if (re.test(t)) return c;
  return null;
}

// Theme files (tailwind.config, theme.ts, tokens.json-like JS) hold the project's deliberate colours.
const THEME_FILE = /(^|[\/])(tailwind\.config|theme|tokens?|colou?rs|palette|design-tokens)\.(c|m)?(j|t)s$/i;

// A value written as a custom-property definition (`--paper: #F6EFE3`) is a deliberate token, not a stray value.
const isDef = (text, at) => /--[\w-]+\s*:\s*$/.test(text.slice(Math.max(0, at - 60), at));

// Every colour / radius / spacing literal in one file: { kind, index, raw, ...value }.
export function extract(text, file = '') {
  const out = [], script = SCRIPT.has(extname(file));
  // colours
  for (const m of text.matchAll(/(?<![\w&#/.$-])#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g)) {
    const before = text.slice(Math.max(0, m.index - 24), m.index);
    if (/(href|to|id|for|xlink:href|url)\s*[=(]\s*["'{`]?\s*$/i.test(before)) continue; // anchors, ids
    if (/(fill|stroke|stop-?color|stopColor)\s*[=:]\s*["'{`]?\s*$/i.test(before)) continue; // drawing colours inside SVG art stay
    if (script && /(^|[{;}])\s*$/.test(before)) continue; // private class fields like `#fade = 1`
    const c = parseColor(m[0]); if (c) out.push({ kind: 'color', index: m.index, raw: m[0], color: c, role: roleAt(text, m.index), def: isDef(text, m.index) || THEME_FILE.test(file), purpose: purposeAt(text, m.index, roleAt(text, m.index)), mode: modeAt(text, m.index), classes: classesAt(text, m.index) });
  }
  for (const m of text.matchAll(/(?<![\w-])(rgba?|hsla?)\(\s*[^()]*\)/gi)) {
    const c = parseColor(m[0]); if (c) out.push({ kind: 'color', index: m.index, raw: m[0], color: c, role: roleAt(text, m.index), def: isDef(text, m.index) || THEME_FILE.test(file), purpose: purposeAt(text, m.index, roleAt(text, m.index)), mode: modeAt(text, m.index), classes: classesAt(text, m.index) });
  }
  // radius: CSS, JS style objects, Tailwind
  const lengths = (decl, at, kind) => {
    for (const v of decl.matchAll(/(-?\d*\.?\d+)(px|rem)\b/g)) {
      const px = v[2] === 'rem' ? parseFloat(v[1]) * 16 : parseFloat(v[1]);
      out.push({ kind, index: at + v.index, raw: v[0], px, unit: v[2], component: kind === 'radius' ? componentAt(text, at) : undefined });
    }
  };
  for (const m of text.matchAll(/border(?:-(?:top|bottom|start|end)-(?:left|right|start|end))?-radius\s*:\s*([^;}\n"'`]+)/g)) lengths(m[1], m.index + m[0].length - m[1].length, 'radius');
  for (const m of text.matchAll(new RegExp(`(?<![\\w-])(?:${SPACE_PROPS})(?:-(?:top|right|bottom|left|inline|block)(?:-(?:start|end))?)?\\s*:\\s*([^;}\\n"'\`]+)`, 'g'))) lengths(m[1], m.index + m[0].length - m[1].length, 'spacing');
  for (const m of text.matchAll(/\b(border(?:Top|Bottom)?(?:Left|Right)?Radius|(?:padding|margin)(?:Top|Right|Bottom|Left|Horizontal|Vertical|Inline|Block)?|gap|rowGap|columnGap)\s*:\s*(?:(-?\d*\.?\d+)(?![\w.%])|(['"])([^'"\n]*)\3)/g)) {
    const kind = /Radius$/.test(m[1]) ? 'radius' : 'spacing';
    if (m[2] != null) out.push({ kind, index: m.index + m[0].lastIndexOf(m[2]), raw: m[2], px: parseFloat(m[2]), unit: '' });
    else lengths(m[4], m.index + m[0].length - m[4].length - 1, kind);
  }
  for (const m of text.matchAll(/font-size\s*:\s*([^;}\n"'`]+)/g)) lengths(m[1], m.index + m[0].length - m[1].length, 'font');
  for (const m of text.matchAll(/\bfontSize\s*:\s*(?:(\d*\.?\d+)(?![\w.%])|(['"])([^'"\n]*)\2)/g)) {
    if (m[1] != null) out.push({ kind: 'font', index: m.index + m[0].lastIndexOf(m[1]), raw: m[1], px: parseFloat(m[1]), unit: '' });
    else lengths(m[3], m.index + m[0].length - m[3].length - 1, 'font');
  }
  const starts = nl(text);
  for (const m of text.matchAll(/(?<![\w-])text-(?:\[(\d*\.?\d+)(px|rem)\]|(xs|sm|base|lg|xl|2xl|3xl|4xl|5xl))(?![\w-]|\])/g)) {
    const line = text.slice(starts[lineOf(starts, m.index) - 1], text.indexOf('\n', m.index) >>> 0);
    if (!TW_CLASS_LINE.test(line)) continue;
    const px = m[1] ? (m[2] === 'rem' ? parseFloat(m[1]) * 16 : parseFloat(m[1])) : TW_FONT[m[3]];
    out.push({ kind: 'font', index: m.index, raw: m[0], px, tw: 'text' });
  }
  for (const m of text.matchAll(/(?<![\w-])(-?)(rounded(?:-(?:t|r|b|l|s|e|tl|tr|bl|br|ss|se|es|ee))?)(?:-(none|sm|md|lg|xl|2xl|3xl|4xl|full)|-\[(\d*\.?\d+)(px|rem)\])?(?![\w-]|\])/g)) {
    const line = text.slice(starts[lineOf(starts, m.index) - 1], text.indexOf('\n', m.index) >>> 0);
    if (!TW_CLASS_LINE.test(line)) continue;
    const px = m[4] ? (m[5] === 'rem' ? parseFloat(m[4]) * 16 : parseFloat(m[4])) : TW_RADIUS[m[3] || ''];
    out.push({ kind: 'radius', index: m.index, raw: m[0], px, tw: m[2], component: componentAt(text, m.index) });
  }
  for (const m of text.matchAll(/(?<![\w-])(-?)((?:p|px|py|pt|pr|pb|pl|ps|pe|m|mx|my|mt|mr|mb|ml|ms|me|gap|gap-x|gap-y|space-x|space-y))-(?:\[(\d*\.?\d+)px\]|(\d+\.5))(?![\w-]|\])/g)) {
    const line = text.slice(starts[lineOf(starts, m.index) - 1], text.indexOf('\n', m.index) >>> 0);
    if (!TW_CLASS_LINE.test(line)) continue;
    out.push({ kind: 'spacing', index: m.index, raw: m[0], px: m[3] != null ? parseFloat(m[3]) : parseFloat(m[4]) * 4, tw: m[2], neg: m[1] });
  }
  out.sort((a, b) => a.index - b.index);
  for (const u of out) u.line = lineOf(starts, u.index);
  return out;
}

// ---------- project scan ----------
function* walk(dir, count) {
  let entries = []; try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (count.n >= MAX_FILES) return;
    if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.startsWith('.')) yield* walk(join(dir, e.name), count); }
    else if (e.isFile() && EXT.has(extname(e.name)) && !/\.min\.(js|css)$/.test(e.name)) { count.n++; yield join(dir, e.name); }
  }
}
export function scanTokens(root) {
  const count = { n: 0 }, uses = [];
  for (const f of walk(root, count)) {
    let text; try { text = readFileSync(f, 'utf8'); } catch { continue; }
    if (text.length > MAX_BYTES) continue;
    const file = relative(root, f);
    for (const u of extract(text, f)) uses.push({ ...u, file });
  }
  return { uses, scannedFiles: count.n, truncated: count.n >= MAX_FILES };
}

// ---------- analysis ----------
const NEAR = 6;        // colours closer than this (CIE76) look the same to most people: a near-duplicate
const TOKEN_NEAR = 25; // farther than this from every token colour: no sensible token, leave it
const HAIRLINE = new Set([0, 1, 2]);
const onGrid = (px, grid) => HAIRLINE.has(Math.abs(px)) || Math.abs(px) % grid === 0;
const snap = (px, grid) => (Math.abs(px) < 3 ? px : Math.sign(px) * Math.max(grid, Math.round(Math.abs(px) / grid) * grid));

// Groups colours into near-duplicate clusters; each cluster's most-used value is its "main" value.
function colourGroups(uses) {
  const by = new Map();
  for (const u of uses) { const k = key(u.color); const e = by.get(k + '|' + (u.mode || 'light')) || { value: k, mode: u.mode || 'light', color: u.color, uses: 0, def: false, purposes: {}, named: null }; e.uses++; e.def ||= !!u.def; if (u.def && u.purpose) e.named = u.purpose; if (u.purpose) e.purposes[u.purpose] = (e.purposes[u.purpose] || 0) + 1; by.set(k + '|' + e.mode, e); }
  // a named variable (--color-error) decides; otherwise a purpose must cover more than half of the uses
  for (const e of by.values()) { const [p, n] = Object.entries(e.purposes).sort((a, b) => b[1] - a[1])[0] || []; e.purpose = e.named || (n * 2 > e.uses ? p : null); }
  // deliberate tokens first, so a stray value joins the token it imitates; two tokens are never merged
  const vals = [...by.values()].sort((a, b) => b.def - a.def || b.uses - a.uses), groups = [];
  for (const v of vals) {
    // never merge two colours that mean different things (an error red and a brand red stay apart)
    const g = !v.def && groups.find((g) => g.main.mode === v.mode && deltaE(g.main.color, v.color) < NEAR && (!v.purpose || !g.main.purpose || v.purpose === g.main.purpose));
    if (g) { g.members.push(v); g.uses += v.uses; } else groups.push({ main: v, members: [v], uses: v.uses });
  }
  return { distinct: vals.length, groups };
}
export const countBy = (arr, f) => { const m = new Map(); for (const x of arr) m.set(f(x), (m.get(f(x)) || 0) + 1); return [...m.entries()].sort((a, b) => b[1] - a[1]); };

export function analyse(uses, set = tokenSet()) {
  const grid = (set.assets.find((a) => a.asset_type === 'spacing' && a.name === 'grid') || { value: 4 }).value;
  const colours = uses.filter((u) => u.kind === 'color'), radii = uses.filter((u) => u.kind === 'radius' && u.px != null), spaces = uses.filter((u) => u.kind === 'spacing');
  const cg = colourGroups(colours);
  return {
    colours: { places: colours.length, distinct: cg.distinct, nearDuplicates: cg.groups.filter((g) => g.members.length > 1).map((g) => ({ main: g.main.value, others: g.members.slice(1).map((m) => m.value), places: g.uses })) },
    radius: { places: radii.length, values: countBy(radii, (u) => (u.px >= 999 ? 'full' : u.px)).map(([v, n]) => ({ px: v, places: n })) },
    spacing: { places: spaces.length, offGrid: spaces.filter((u) => !onGrid(u.px, grid)).length, grid },
  };
}

// ---------- planning changes ----------
// target 'lineandstone' (or another set id): every value moves to the closest token.
// target 'project': no outside set; near-duplicates move to their group's main value, radii to the project's
// most-used nearby radius, spacing to the grid.
// The project's own brand colour family (e.g. an indigo primary with its hover and tint shades) usually has no
// close token. With primary: true it moves to the set's accent: shades by lightness, light tints to a surface.
const lch = (c) => { const [L, a, b] = lab(c); return { L, C: Math.hypot(a, b), h: (Math.atan2(b, a) * 180) / Math.PI }; };
function primaryFamily(colours) {
  const sat = colours.filter((u) => lch(u.color).C > 25), fam = new Map();
  for (const u of sat) { const h = lch(u.color).h; const k = [...fam.keys()].find((x) => Math.abs(((h - x + 540) % 360) - 180) < 25); fam.set(k ?? h, [...(fam.get(k ?? h) || []), u]); }
  const best = [...fam.values()].sort((a, b) => b.length - a.length)[0] || [];
  return new Set(best.map((u) => key(u.color)));
}

export function plan(uses, target = 'lineandstone', { primary = false } = {}) {
  const set = tokenSet(target === 'project' ? 'lineandstone' : target);
  const grid = (set.assets.find((a) => a.asset_type === 'spacing' && a.name === 'grid') || { value: 4 }).value;
  // first version: light-mode tokens only (dark-mode values need to know which theme a rule belongs to)
  const tokColours = set.assets.filter((a) => a.asset_type === 'color' && a.mode !== 'dark').map((a) => ({ ...a, color: parseColor(a.value) }));
  let radiusTokens = set.assets.filter((a) => a.asset_type === 'radius').map((a) => ({ name: a.name, px: a.value }));
  const changes = [], kept = [];
  const fam = primary ? primaryFamily(uses.filter((u) => u.kind === 'color' && !tokColours.some((t) => deltaE(t.color, u.color) <= TOKEN_NEAR))) : new Set();
  // Light backgrounds keep their order and stay apart: a page grey, a white card and a tinted banner must not all
  // become the same token (the screen would lose its layers). Lightest first, each takes the closest unused token.
  let famMain = null;
  if (primary && fam.size) { const top = uses.filter((u) => u.kind === 'color' && fam.has(key(u.color))); const m = countBy(top, (u) => key(u.color))[0][0]; const c = parseColor(m); famMain = tokColours.filter((t) => t.role === 'accent' && lch(t.color).C > 40 && t.name !== 'tianhuang-gold').reduce((a, t) => (Math.abs(lch(t.color).L - lch(c).L) < Math.abs(lch(a.color).L - lch(c).L) ? t : a)); }
  const surfaceMap = new Map();
  if (target !== 'project') {
    const layers = tokColours.filter((t) => t.role === 'surface' || t.role === 'border').sort((a, b) => lch(b.color).L - lch(a.color).L);
    const seen = new Map();
    for (const u of uses) if (u.kind === 'color' && u.role !== 'border' && u.role !== 'text' && lch(u.color).L > 80 && (lch(u.color).C < 15 || primary)) seen.set(key(u.color), u.color);
    let last = -1;
    for (const [k, c] of [...seen].sort((a, b) => lch(b[1]).L - lch(a[1]).L)) {
      const free = layers.slice(last + 1).filter((t) => deltaE(t.color, c) <= TOKEN_NEAR);
      if (!free.length) continue;
      const t = free.reduce((a, t) => (deltaE(t.color, c) < deltaE(a.color, c) ? t : a));
      last = layers.indexOf(t); surfaceMap.set(k, t);
    }
  }
  const colourMain = new Map();
  if (target === 'project') for (const g of colourGroups(uses.filter((u) => u.kind === 'color')).groups) for (const m of g.members) if (m !== g.main) colourMain.set(m.value, g.main);
  if (target === 'project') {
    // the project's own radius scale: values used, most-used first; a value within 2px of a more-used one joins it
    const scale = [];
    for (const [px] of countBy(uses.filter((u) => u.kind === 'radius' && u.px != null && u.px < 999), (u) => u.px)) if (!scale.some((s) => Math.abs(s.px - px) <= 2)) scale.push({ name: `${px}px`, px });
    radiusTokens = [...scale, { name: 'full', px: 9999 }];
  }
  for (const u of uses) {
    if (u.kind === 'color') {
      let to, token;
      if (target === 'project') { const m = colourMain.get(key(u.color)); if (!m) continue; to = m.color; token = m.value; }
      else {
        let best = null, d = Infinity;
        if (STATUS.has(u.purpose)) { kept.push({ file: u.file, line: u.line, kind: 'color', value: u.raw, reason: `${u.purpose} colour: has its own meaning` }); continue; }
        if (surfaceMap.has(key(u.color)) && u.role !== 'border' && u.role !== 'text') { best = surfaceMap.get(key(u.color)); d = 0; }
        else for (const t of tokColours) { if (u.role === 'border' && t.role !== 'border' && t.role !== 'accent') continue; const e = deltaE(u.color, t.color); if (e < d) { d = e; best = t; } }
        if (d > TOKEN_NEAR && primary && fam.has(key(u.color))) {
          const L = lch(u.color).L, pool = tokColours.filter((t) => (L > 85 ? t.role === 'surface' : t.role === 'accent' && lch(t.color).C > 40 && t.name !== 'tianhuang-gold'));
          best = pool.reduce((a, t) => (Math.abs(lch(t.color).L - L) < Math.abs(lch(a.color).L - L) ? t : a)); d = 0;
        }
        if (primary && famMain && best === famMain && !fam.has(key(u.color))) { kept.push({ file: u.file, line: u.line, kind: 'color', value: u.raw, reason: 'kept apart from the brand colour (e.g. a danger red)' }); continue; }
        if (d > TOKEN_NEAR) { kept.push({ file: u.file, line: u.line, kind: 'color', value: u.raw, reason: 'no close token colour' }); continue; }
        to = best.color; token = best.name;
      }
      const raw = formatLike(u.raw, to, u.color.a);
      if (key(to) !== key(u.color)) changes.push({ file: u.file, line: u.line, index: u.index, kind: 'color', from: u.raw, to: raw, token, color: u.color });
    } else if (u.kind === 'radius') {
      if (u.px == null) continue;
      const pill = u.px >= 999;
      const best = pill ? radiusTokens.find((t) => t.px >= 999) : radiusTokens.filter((t) => t.px < 999).reduce((a, t) => (Math.abs(t.px - u.px) < Math.abs(a.px - u.px) ? t : a), { px: Infinity });
      if (!best || !isFinite(best.px) || u.px === 0 || pill || best.px === u.px) continue;
      changes.push({ file: u.file, line: u.line, index: u.index, kind: 'radius', from: u.raw, to: writeLength(u, best.px), token: best.name });
    } else if (u.kind === 'spacing') {
      if (onGrid(u.px, grid)) continue;
      const px = snap(u.px, grid);
      changes.push({ file: u.file, line: u.line, index: u.index, kind: 'spacing', from: u.raw, to: writeLength(u, px), token: `${grid}px grid` });
    }
  }
  // tints of a colour kept apart (the pink border of a danger zone) stay with it
  const apart = kept.filter((k) => /apart/.test(k.reason)).map((k) => lch(parseColor(k.value)).h);
  const sameHue = (c) => { const x = lch(c); return x.C > 12 && apart.some((h) => Math.abs(((x.h - h + 540) % 360) - 180) < 25); };
  const out = [];
  for (const c of changes) {
    if (c.kind === 'color' && apart.length && sameHue(c.color) && !fam.has(key(c.color))) kept.push({ file: c.file, line: c.line, kind: 'color', value: c.from, reason: 'kept apart from the brand colour (e.g. a danger red)' });
    else { delete c.color; out.push(c); }
  }
  return { changes: out, kept };
}
const TW_NAME = Object.fromEntries(Object.entries(TW_RADIUS).map(([k, v]) => [v, k]));
export function writeLength(u, px) {
  if (u.tw && u.kind === 'radius') { const n = px >= 999 ? 'full' : TW_NAME[px]; return `${u.raw.startsWith('-') ? '-' : ''}${u.tw}${n == null ? `-[${px}px]` : n === '' ? '' : `-${n}`}`; }
  if (u.tw) return `${u.neg || ''}${u.tw}-${px % 4 === 0 ? px / 4 : `[${px}px]`}`;
  const sign = u.px < 0 ? '-' : '', a = Math.abs(px);
  if (u.unit === 'rem') return `${sign}${+(a / 16).toFixed(4)}rem`;
  return `${sign}${a}${u.unit}`;
}

// Applies planned changes to the files (exact positions; a file that changed since the scan is skipped).
export function apply(root, changes) {
  const byFile = new Map(); for (const c of changes) (byFile.get(c.file) || byFile.set(c.file, []).get(c.file)).push(c);
  const done = [], skipped = [];
  for (const [file, cs] of byFile) {
    const f = join(root, file); let text = readFileSync(f, 'utf8');
    if (cs.some((c) => text.slice(c.index, c.index + c.from.length) !== c.from)) { skipped.push(file); continue; }
    for (const c of [...cs].sort((a, b) => b.index - a.index)) text = text.slice(0, c.index) + c.to + text.slice(c.index + c.from.length);
    writeFileSync(f, text); done.push(file);
  }
  return { files: done, skipped };
}

// ---------- tool entry points ----------
const rootOf = (p) => resolve(p || process.cwd());
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function auditTokens({ path } = {}) {
  const root = rootOf(path), s = scanTokens(root), a = analyse(s.uses);
  if (!s.uses.length) return { summary: 'No colours, radii or spacing values were found in this project.', scannedFiles: s.scannedFiles };
  const near = a.colours.nearDuplicates.length, offGrid = a.spacing.offGrid, radii = a.radius.values.length;
  const parts = [`${plural(a.colours.distinct, 'colour')} in ${plural(a.colours.places, 'place')}`];
  if (near) parts.push(`${plural(near, 'group')} of colours that look the same but are not`);
  if (radii) parts.push(`${plural(radii, 'corner radius')}`.replace('radiuss', 'radii'));
  if (offGrid) parts.push(`${plural(offGrid, 'spacing value')} off the ${a.spacing.grid}px grid`);
  const tidy = !near && !offGrid && radii <= 4;
  return { summary: tidy ? `Colours, corners and spacing look consistent (${parts.join(', ')}). Nothing to tidy.` : `This project uses ${parts.join(', ')}. Say "unify the colours" to tidy them.`, ...a, scannedFiles: s.scannedFiles, truncated: s.truncated, detail: 'Show the user only the summary. Show the screen before and after rather than a list of values.' };
}
export function unifyTokens({ path, target = 'project', primary = false, confirm = false } = {}) {
  const root = rootOf(path), s = scanTokens(root), p = plan(s.uses, target, { primary });
  const by = (k) => p.changes.filter((c) => c.kind === k).length;
  const apartN = p.kept.filter((k) => /apart|meaning/.test(k.reason)).length, far = p.kept.length - apartN;
  const name = target === 'project' ? "this project's own main values" : `the ${tokenSet(target).title} tokens`;
  const summary = p.changes.length
    ? `Unifying to ${name} changes ${plural(p.changes.length, 'place')} (colours ${by('color')}, corners ${by('radius')}, spacing ${by('spacing')})${far ? `; ${plural(far, 'colour')} with no close token stay as they are${primary || target === 'project' ? '' : ' (say "use the accent for our brand colour" to move the main brand colour too)'}` : ''}${apartN ? `; ${plural(apartN, 'place')} of status colours (error, warning, success, info) stay as they are because they mean something` : ''}.`
    : `Nothing to change: everything already matches ${name}.`;
  if (!confirm || !p.changes.length) return { summary, changes: p.changes.length, kept: p.kept.length, next: p.changes.length ? 'Show the user the summary and ask once. If they agree, call again with confirm: true. Afterwards show the same screen before and after.' : undefined };
  const r = apply(root, p.changes);
  return { summary: `Changed ${plural(p.changes.length, 'place')} in ${plural(r.files.length, 'file')}.${r.skipped.length ? ` Skipped ${r.skipped.length} file(s) that changed during the run; run it again.` : ''}`, files: r.files, skipped: r.skipped, kept: p.kept };
}

// ---------- the project's palette: what each colour is for ----------
// Read once from the code (named variables and the colours the project really uses), remembered per project,
// then every colour the AI writes later is compared with it BY PURPOSE. Only colours that break the palette are
// reported: a near-copy of a palette colour, a status colour that is not the project's one, or a new colour.
const PALETTE_MIN_USES = 2;
export function readPalette(uses) {
  const { groups } = colourGroups(uses.filter((u) => u.kind === 'color' && u.color.a === 1));
  return groups.filter((g) => g.main.def || g.uses >= PALETTE_MIN_USES)
    .map((g) => {
      const vals = new Set(g.members.map((m) => m.value));
      const on = [...new Set(uses.filter((u) => u.kind === 'color' && vals.has(key(u.color)) && (u.mode || 'light') === g.main.mode && u.role).flatMap((u) => (u.classes || []).map((c) => `${c}|${u.role}`)))];
      return { asset_type: 'color', value: g.main.value, mode: g.main.mode, purpose: g.main.purpose, uses: g.uses, named: g.main.def, ...(on.length ? { on } : {}) };
    });
}
export function checkColours(uses, palette) {
  const issues = [], ALL = palette.filter((p) => (p.asset_type || 'color') === 'color').map((p) => ({ ...p, mode: p.mode || 'light', color: parseColor(p.value) }));
  for (const u of uses) {
    if (u.kind !== 'color' || u.def) continue;
    const P = ALL.filter((p) => p.mode === (u.mode || 'light'));
    if (!P.length) continue;
    const k = key(u.color);
    if (P.some((p) => p.value === k && (!u.purpose || !p.purpose || p.purpose === u.purpose))) continue;
    // the same element (class) already has a colour for this job in the project: that is the one to use
    const byClass = u.role && (u.classes || []).length && P.find((p) => (p.on || []).some((o) => u.classes.some((c) => o === `${c}|${u.role}`)));
    if (byClass && byClass.value === k) continue;
    const want = (u.purpose && P.filter((p) => p.purpose === u.purpose).sort((a, b) => b.uses - a.uses)[0]) || byClass;
    const nearest = P.reduce((a, p) => (deltaE(p.color, u.color) < (a ? deltaE(a.color, u.color) : Infinity) ? p : a), null);
    const d = nearest ? deltaE(nearest.color, u.color) : Infinity;
    const base = { file: u.file, line: u.line, found: u.raw };
    if (want && want.value !== k) issues.push({ ...base, problem: 'purpose', purpose: u.purpose, want: formatLike(u.raw, want.color, u.color.a), why: u.purpose && want.purpose === u.purpose ? `this project's ${u.purpose} colour is ${want.value}` : `this element uses ${want.value} elsewhere in the project` });
    else if (d < NEAR) issues.push({ ...base, problem: 'near-copy', want: formatLike(u.raw, nearest.color, u.color.a), why: `looks the same as ${nearest.value}${nearest.purpose ? ` (${nearest.purpose})` : ''}` });
    else if (!u.purpose && u.color.a === 1) issues.push({ ...base, problem: 'new', closest: d < TOKEN_NEAR ? nearest.value : null, why: 'a colour the project has not used before' });
  }
  return issues;
}
const purposeLine = (pal) => { const named = pal.filter((p) => p.purpose); return named.length ? ` (${named.map((p) => `${p.purpose} ${p.value}`).join(', ')})` : ''; };
export function checkTokens({ path, files, refresh = false } = {}) {
  const root = rootOf(path), s = scanTokens(root);
  let palette = project(root).palette, learned = false;
  if (!palette || refresh) { palette = readPalette(s.uses); learned = true; setProject(root, { palette }); }
  if (!palette.length) return { summary: 'No colours in this project yet. Nothing to check.' };
  const want = Array.isArray(files) && files.length ? files.map((f) => relative(root, resolve(root, f)).replace(/\\/g, '/')) : null;
  const uses = want ? s.uses.filter((u) => want.includes(u.file.replace(/\\/g, '/'))) : s.uses;
  const issues = checkColours(uses, palette);
  const note = learned ? ` Picker read this project's ${palette.length} colours${purposeLine(palette)} and will remember them on this computer.` : '';
  if (!issues.length) return { summary: `All colours match the project palette.${note}`, palette };
  const n = (p) => issues.filter((i) => i.problem === p).length;
  const parts = [n('purpose') && `${n('purpose')} status or brand colour${n('purpose') > 1 ? 's' : ''} that differ from the project's`, n('near-copy') && `${n('near-copy')} near-cop${n('near-copy') > 1 ? 'ies' : 'y'} of a palette colour`, n('new') && `${n('new')} new colour${n('new') > 1 ? 's' : ''}`].filter(Boolean).join(', ');
  return { summary: `${issues.length} colour${issues.length > 1 ? 's' : ''} break the project palette: ${parts}.${note}`, palette, issues,
    next: 'Tell the user the summary in one line. Fix purpose and near-copy issues by editing the line to the wanted value. For a new colour, ask once whether it is intended; if it is, call check_tokens with refresh: true after the change so Picker remembers it.' };
}
