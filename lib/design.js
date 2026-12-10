// Picker 2.0: help the user set down one style spec for their project, and hand it to their own AI as files.
// Everything here runs on this computer and writes only the files the user asked for. Nothing is uploaded.
// The spec is built from the user's answers (their AI can read the project first and fill in what it finds),
// a LINE & STONE style kit (free base colours, or the full kit from their download), or both.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchDirs, openZip } from './locate.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = JSON.parse(readFileSync(join(HERE, '..', 'data', 'kits-base.json'), 'utf8'));
const MARK = 'picker:style';
const SITE = 'https://lineandstoneco.com';

// ---------- presets the questions offer ----------
export const CORNERS = { sharp: 2, soft: 6, round: 12, pill: 12 };
const levelsOf = (style, medium) => {
  const m = medium ?? CORNERS[style] ?? 6;
  return { small: Math.max(2, Math.round(m / 2)), medium: m, large: Math.round((m * 5) / 3), full: 9999 };
};
const ELEMENTS = ['checkbox', 'tooltip', 'badge', 'tag', 'button', 'input', 'select', 'menu', 'toast', 'card', 'dialog', 'sheet', 'image', 'popover', 'avatar', 'switch', 'chip'];
const mapOf = (style) => Object.fromEntries(ELEMENTS.map((e) => [e,
  ['checkbox', 'tooltip'].includes(e) ? 'small'
    : ['avatar', 'switch'].includes(e) ? 'full'
      : ['badge', 'tag', 'chip'].includes(e) ? (style === 'sharp' ? 'small' : 'full')
        : e === 'button' ? (style === 'pill' ? 'full' : 'medium')
          : ['card', 'dialog', 'sheet', 'image', 'popover'].includes(e) ? 'large' : 'medium']));
export const SPACING = { 4: [4, 8, 12, 16, 24, 32, 48, 64], 8: [4, 8, 16, 24, 32, 40, 56, 80] };
export const TYPE = { compact: [12, 14, 16, 20, 24, 32], comfortable: [13, 15, 17, 22, 30, 40] };
export const SHADOW = { flat: { sm: 'none', md: '0 0 0 1px rgba(0,0,0,.08)' }, soft: { sm: '0 1px 3px rgba(0,0,0,.06)', md: '0 16px 36px -16px rgba(0,0,0,.20)' }, raised: { sm: '0 1px 2px rgba(0,0,0,.08), 0 2px 6px rgba(0,0,0,.06)', md: '0 20px 40px -12px rgba(0,0,0,.28)' } };
export const ROLES = {
  brand: 'Primary buttons, active states, key highlights',
  'on-brand': 'Text and icons on a brand fill',
  'brand-2': 'Charts, tags, small accents; never a second primary',
  text: 'Headings and body',
  'text-muted': 'Labels, meta, helper text',
  surface: 'Page background',
  'surface-shade': 'Cards, panels, inputs',
  'surface-raised': 'Sidebars, hover, selected rows',
  border: 'Dividers, input and card borders',
  success: 'Done, settled, saved',
  warning: 'Pending, needs a look',
  danger: 'Errors and destructive actions',
  info: 'Neutral notices',
};
// ---------- contrast (WCAG 2) ----------
const lum = (h) => { const x = hex(h).slice(1); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0); };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return Math.round(((x + 0.05) / (y + 0.05)) * 10) / 10; };
const bestInk = (bg, inks) => inks.filter(Boolean).reduce((best, c) => (contrast(c, bg) > contrast(best, bg) ? c : best));
// text roles that sit on a fill; each pair is checked in light and in dark
const PAIRS = [['text', 'surface'], ['text', 'surface-shade'], ['text', 'surface-raised'], ['text-muted', 'surface'], ['text-muted', 'surface-shade'], ['on-brand', 'brand'], ['on-brand-2', 'brand-2'], ['brand-ink', 'surface'], ['brand-2-ink', 'surface'], ['success', 'surface'], ['warning', 'surface'], ['danger', 'surface'], ['info', 'surface']];
const ON = { brand: 'on-brand', 'brand-2': 'on-brand-2' };
function checkContrast(s, given) {
  const modes = s.dark ? ['light', 'dark'] : ['light'], col = (r, m) => s.colours[r]?.[m] || (m === 'dark' ? null : undefined);
  // a fill with no text colour of its own gets one (white or the darkest text colour, whichever reads better); the user's own colours are never changed
  for (const [fill, on] of Object.entries(ON)) {
    if (!s.colours[fill] || (given.has(on) && s.colours[on])) continue;
    const o = { use: ROLES[on] || `Text and icons on a ${fill} fill`, auto: true };
    for (const m of modes) { const bg = col(fill, m); if (bg) o[m] = bestInk(bg, ['#ffffff', col('text', 'light'), '#111111']); }
    if (o.light || o.dark) s.colours[on] = { ...(s.colours[on] || {}), ...o };
  }
  s.contrast = [];
  for (const m of modes) for (const [fg, bg] of PAIRS) {
    const a = col(fg, m), b = col(bg, m); if (!a || !b) continue;
    const r = contrast(a, b); if (r < 4.5) s.contrast.push({ mode: m, text: fg, on: bg, ratio: r });
  }
  if (s.contrast.length) s.notes.push(`Contrast below 4.5:1 for small text: ${s.contrast.map((c) => `${c.text} on ${c.on} ${c.ratio}:1${c.mode === 'dark' ? ' (dark)' : ''}`).join(', ')}. Use these pairs only for large text or change one colour.`);
}
// fonts: Latin fonts have no Chinese, Japanese or Korean glyphs; add the usual system fallbacks so those characters do not drop to a random font
const CJK = '"PingFang SC", "Hiragino Sans", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const CJK_RE = /PingFang|Hiragino|Noto Sans (CJK|SC|TC|JP|KR)|Source Han|YaHei|Heiti|Songti|Meiryo|Yu Gothic|Malgun|Apple SD Gothic/i;
const withCjk = (f) => (CJK_RE.test(f) ? f : `${String(f).replace(/,\s*(sans-serif|serif|system-ui)\s*$/i, '')}, ${CJK}`);
const latinOnly = (f) => !/^(system-ui|-apple-system|sans-serif|serif|ui-)/i.test(firstFam(f)) && !CJK_RE.test(firstFam(f));

const LIBS = ['lineandstone', 'lucide', 'heroicons', 'tabler', 'phosphor', 'feather', 'material', 'sf-symbols', 'material-symbols'];

// ---------- kits: free base colours, and full kits the user downloaded ----------
const KITFILE = /line-?(and|&)?-?stone[-_ ]([a-z-]+?)[-_ ]kit/i;
function ownedKits(dirs = searchDirs(true)) {
  const out = new Map();
  const look = (dir, depth) => {
    let names = []; try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name), m = name.match(KITFILE);
      if (m && !out.has(m[2].toLowerCase())) { const k = readKit(p); if (k) out.set(m[2].toLowerCase(), { ...k, from: p }); }
      else if (depth === 0 && /line.?(and|&).?stone/i.test(name)) look(p, 1);
    }
  };
  for (const d of dirs) look(d, 0);
  return out;
}
function readKit(p) {
  try {
    if (/\.zip$/i.test(p)) { const z = openZip(p); for (const n of z.entries.keys()) if (/\/picker\/[^/]+\.json$/.test(n)) return JSON.parse(z.read(n)); return null; }
    if (statSync(p).isDirectory()) { const d = join(p, 'picker'); const f = readdirSync(d).find((x) => x.endsWith('.json')); return f ? JSON.parse(readFileSync(join(d, f), 'utf8')) : null; }
  } catch { return null; }
  return null;
}
export function listKits(dirs) {
  const owned = ownedKits(dirs);
  return BASE.kits.map((k) => ({ id: k.id, title: k.title, mood: k.mood, best_for: k.best_for, have: owned.has(k.id) ? 'full kit (from your download)' : 'base colours (free)', preview: `${SITE}/picker/kits/#${k.id}` }));
}

// ---------- the questions ----------
export function questions({ kit } = {}) {
  const base = kit ? BASE.kits.find((k) => k.id === kit) : null;
  return {
    how: 'Fill in what the project already has first (read its theme, CSS variables, Tailwind config or asset catalog), then ask the user only the questions still open, one block at a time, each with its default so they can just say "yes". Never ask about something the project already answers clearly; tell the user what you found instead. When done, call save_style with the answers.',
    kits: listKits(),
    blocks: [
      { id: 'icons', ask: 'Which icon set, at what size and stroke?', fields: { library: { options: ['current', ...LIBS], default: 'current', note: 'Default: keep the icon set the project already uses (pass its name, e.g. lucide or sf-symbols, when you know it). LINE & STONE icons are optional; offer them only if the user wants new icons. A new project with no icon set yet: ask which set to use (do not pass current), mentioning that LINE & STONE has free icons and the platform\'s own set (SF Symbols, Material Symbols) is also fine.' }, size: { options: [16, 20, 22, 24], default: 20 }, stroke: { options: [1, 1.25, 1.5, 2], default: 1.5 } } },
      { id: 'colours', ask: base ? `Use the ${base.title} colours, or keep the project's own?` : 'Keep the project\'s own colours, or start from a LINE & STONE kit?', fields: { kit: { options: [null, ...BASE.kits.map((k) => k.id)], default: kit || null, note: 'null = the project\'s own colours. A kit gives the 4 main colours free; the full kit (every role, light and dark) comes with the kit download.' }, roles: { roles: ROLES, note: 'For each role give a light value, and a dark value if the app has a dark mode. Read them from the project where they exist; leave a role out if the project has no such use.' }, dark: { options: [true, false], default: true } } },
      { id: 'spacing', ask: 'Spacing on a 4px or an 8px grid?', fields: { grid: { options: [4, 8], default: 4, scales: SPACING } } },
      { id: 'corners', ask: 'Which corner style?', fields: { style: { options: Object.keys(CORNERS), default: 'soft', medium: CORNERS, note: 'Sharp 2px, soft 6px, round 12px, pill = round with fully round buttons and tags. Small, medium and large follow from the one choice. If the project already has a clear medium radius, pass it as medium.' } } },
      { id: 'type', ask: 'Compact or comfortable text sizes, and which fonts?', fields: { scale: { options: Object.keys(TYPE), default: 'compact', scales: TYPE }, heading_font: { default: 'system-ui' }, body_font: { default: 'system-ui' } } },
      { id: 'depth', ask: 'Flat, soft or raised shadows?', fields: { shadow: { options: Object.keys(SHADOW), default: 'soft' } } },
    ],
  };
}

// ---------- answers -> one spec ----------
const hex = (v) => (typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v.trim()) ? v.trim().toLowerCase() : null);
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null);
export function buildSpec(a = {}) {
  const owned = a.kit ? ownedKits(a._dirs).get(a.kit) : null, base = a.kit ? BASE.kits.find((k) => k.id === a.kit) : null;
  if (a.kit && !base) return { error: `No LINE & STONE kit called "${a.kit}". Kits: ${BASE.kits.map((k) => k.id).join(', ')}.` };
  const K = (t) => owned ? owned.assets.find((x) => x.asset_type === t) : null;
  const label = a.kit ? base.title : 'own style', day = a.date === false ? '' : ` · ${a.date || new Date().toISOString().slice(0, 10)}`;
  const s = { name: a.name ? `${a.name} · ${label}${day}` : a.kit ? null : `Design spec${day}`, kit: a.kit ? { id: a.kit, title: base.title, full: !!owned } : null, colours: {}, notes: [] };
  // colours: full kit < free base < the user's own answers (the user always wins)
  if (owned) for (const c of owned.assets.filter((x) => x.asset_type === 'color')) { s.colours[c.name] ||= { use: c.use || ROLES[c.name] || '' }; s.colours[c.name][c.mode] = c.value; }
  else if (base) for (const [n, v] of Object.entries(base.colours)) s.colours[n] = { light: v, use: ROLES[n] };
  for (const [n, v] of Object.entries(a.colours || a.roles || {})) {
    const o = typeof v === 'string' ? { light: v } : v || {};
    const name = String(n).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const light = hex(o.light), dark = hex(o.dark);
    if (!light && !dark) { s.notes.push(`Colour ${n} was skipped: give it as #rrggbb.`); continue; }
    s.colours[name] = { ...(s.colours[name] || {}), ...(light ? { light } : {}), ...(dark ? { dark } : {}), use: o.use || s.colours[name]?.use || ROLES[name] || '' };
  }
  const given = new Set(Object.keys(a.colours || a.roles || {}).map((n) => String(n).toLowerCase().replace(/[^a-z0-9-]+/g, '-')));
  if (!Object.keys(s.colours).length) s.notes.push('No colours yet: the spec says to keep the project\'s current colours until roles are named.');
  s.dark = a.dark !== false && Object.values(s.colours).some((c) => c.dark);
  checkContrast(s, owned ? new Set(Object.keys(s.colours)) : given);
  if (a.kit && !owned) s.notes.push(`Only the 4 main ${base.title} colours are free; the other roles and the dark set come with the full kit (${SITE}/picker/kits/).`);
  // icons
  const ic = a.icons || {}, kic = K('icon');
  s.icons = { library: ic.library ? String(ic.library).toLowerCase() : kic ? 'lineandstone' : 'current', size: num(ic.size) || kic?.size || 20, stroke: num(ic.stroke) || kic?.stroke || 1.5 };
  // spacing
  const sp = a.spacing || {}, ksp = K('spacing');
  const grid = [4, 8].includes(Number(sp.grid)) ? Number(sp.grid) : ksp?.grid || 4;
  s.spacing = { grid, scale: Array.isArray(sp.scale) && sp.scale.every(num) ? sp.scale.map(Number) : (!sp.grid && ksp ? ksp.scale : SPACING[grid]) };
  // corners
  const co = typeof a.corners === 'string' ? { style: a.corners } : a.corners || {}, kra = K('radius');
  if (num(co.medium) >= 100) { s.notes.push(`A corner of ${co.medium}px means fully round, so the corner style is pill (buttons and tags round, other corners ${CORNERS.pill}px).`); co.style = 'pill'; delete co.medium; }
  const style = CORNERS[co.style] !== undefined ? co.style : kra?.style || 'soft';
  s.radius = co.style || co.medium ? { style, levels: levelsOf(style, num(co.medium)), map: mapOf(style) } : kra ? { style: kra.style, levels: kra.levels, map: kra.map } : { style, levels: levelsOf(style), map: mapOf(style) };
  // type
  const ty = a.type || {}, kfs = K('font-size'), kff = K('font-family');
  s.type = { scale: Array.isArray(ty.scale) ? ty.scale.map(Number) : TYPE[ty.scale] || kfs?.scale || TYPE.compact, heading: ty.heading_font || kff?.display || 'system-ui, sans-serif', heading_weight: num(ty.heading_weight) || kff?.display_weight || 600, body: ty.body_font || kff?.text || 'system-ui, sans-serif' };
  s.type.latinHeading = latinOnly(s.type.heading); s.type.heading = withCjk(s.type.heading); s.type.body = withCjk(s.type.body);
  // depth, focus, overlay
  const ksh = K('shadow'), kfr = K('focus-ring'), kov = K('overlay');
  s.shadow = SHADOW[a.shadow || a.depth?.shadow] || ksh && { sm: ksh.sm, md: ksh.md } || SHADOW.soft;
  s.focus = kfr ? { width: kfr.width, offset: kfr.offset, color: kfr.color } : { width: 2, offset: 2, color: 'brand' };
  s.overlay = kov ? { light: kov.light, dark: kov.dark } : { light: 'rgba(0,0,0,0.45)', dark: 'rgba(0,0,0,0.6)' };
  return s;
}

// ---------- spec -> files ----------
const ROLE_ORDER = Object.keys(ROLES);
const roleNames = (s) => [...ROLE_ORDER.filter((r) => s.colours[r]), ...Object.keys(s.colours).filter((r) => !ROLE_ORDER.includes(r))];
const TYPE_ROLES = ['small', 'body', 'lead', 'heading', 'title', 'display'];
const typeRoles = (s) => Object.fromEntries(s.type.scale.slice(0, 6).map((v, i) => [TYPE_ROLES[i], v]));
const spaceName = (i) => `s${i + 1}`;

// DESIGN.md in Google Stitch's open format (github.com/google-labs-code/design.md, spec "alpha"): YAML front matter
// with the tokens, then the canonical ## sections in their order. Values match design/tokens.json (DTCG 2025.10).
const q = (v) => `"${String(v).replace(/"/g, '\\"')}"`;
const firstFam = (f) => String(f).split(',')[0].trim().replace(/^["']|["']$/g, '');
export function designMd(s, platforms, { tokens = 'design/tokens.json' } = {}) {
  const names = roleNames(s), tr = typeRoles(s), Y = ['---', 'version: alpha', `name: ${q(s.name || (s.kit ? `LINE & STONE ${s.kit.title}` : 'Design spec'))}`, `description: ${q('Every new screen and every change follows this file.')}`];
  if (names.length) {
    Y.push('colors:');
    if (s.colours.brand?.light && !s.colours.primary) Y.push(`  primary: ${q('{colors.brand}')}`);
    for (const n of names) if (s.colours[n].light) Y.push(`  ${n}: ${q(s.colours[n].light)}`);
    const dk = names.filter((n) => s.colours[n].dark);
    if (s.dark && dk.length) { Y.push('  dark:'); for (const n of dk) Y.push(`    ${n}: ${q(s.colours[n].dark)}`); }
  }
  Y.push('typography:');
  for (const [k, v] of Object.entries(tr)) { const head = ['heading', 'title', 'display'].includes(k); Y.push(`  ${k}:`, `    fontFamily: ${q(firstFam(head ? s.type.heading : s.type.body))}`, `    fontSize: ${v}px`, `    fontWeight: ${head ? s.type.heading_weight : 400}`); }
  Y.push('rounded:', ...Object.entries(s.radius.levels).map(([k, v]) => `  ${k}: ${v}px`));
  Y.push('spacing:', ...s.spacing.scale.map((v, i) => `  ${spaceName(i)}: ${v}px`));
  const has = (r) => names.includes(r) && s.colours[r].light, ref = (r) => q(`{colors.${r}}`), C = [];
  if (has('brand')) C.push(['button-primary', { backgroundColor: ref('brand'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}), rounded: q(`{rounded.${s.radius.map.button === 'full' ? 'full' : s.radius.map.button || 'medium'}}`), typography: q('{typography.body}'), padding: `${s.spacing.scale[2]}px` }]);
  if (has('surface-shade') || has('surface')) C.push(['card', { backgroundColor: ref(has('surface-shade') ? 'surface-shade' : 'surface'), ...(has('text') ? { textColor: ref('text') } : {}), rounded: q(`{rounded.${s.radius.map.card || 'large'}}`), padding: `${s.spacing.scale[3]}px` }]);
  if (has('text') && has('surface')) C.push(['page', { backgroundColor: ref('surface'), textColor: ref('text'), typography: q('{typography.body}') }]);
  if (has('text-muted') && has('surface')) C.push(['caption', { backgroundColor: ref('surface'), textColor: ref('text-muted'), typography: q('{typography.small}') }]);
  if (has('brand-ink') && has('surface')) C.push(['link', { backgroundColor: ref('surface'), textColor: ref('brand-ink') }]);
  if (has('surface-raised') && has('text')) C.push(['sidebar', { backgroundColor: ref('surface-raised'), textColor: ref('text') }]);
  if (has('border')) C.push(['divider', { backgroundColor: ref('border'), height: '1px' }]);
  if (has('brand-2')) C.push(['tag', { backgroundColor: ref('brand-2'), ...(has('on-brand-2') ? { textColor: ref('on-brand-2') } : {}), rounded: q('{rounded.full}'), typography: q('{typography.small}') }]);
  for (const st of ['success', 'warning', 'danger', 'info']) if (has(st) && has('surface')) C.push([`status-${st}`, { backgroundColor: ref('surface'), textColor: ref(st), typography: q('{typography.small}') }]);
  if (C.length) { Y.push('components:'); for (const [n, props] of C) { Y.push(`  ${n}:`); for (const [k, v] of Object.entries(props)) Y.push(`    ${k}: ${v}`); } }
  Y.push('---', '');
  const L = [...Y, `<!-- ${MARK}: written by Picker by LINE & STONE. Edit it freely.${tokens ? ` The same values are in ${tokens} (DTCG), next to this file.` : ''} -->`, ''];
  L.push('## Overview', '', `${s.kit ? `Style: LINE & STONE ${s.kit.title}${s.kit.full ? '' : ' (base colours)'}. ` : ''}Every new screen and every change follows this file. When something is not covered, use the nearest rule here; never invent a new colour, size, corner or icon set.`, '');
  L.push('## Colors', '');
  if (names.length) {
    L.push('Use the role, never a raw colour value in a screen.' + (s.dark ? ' Dark values are under colors.dark; every screen works in light and dark.' : ''), '');
    for (const n of names) { const c = s.colours[n]; L.push(`- **${n}** (${c.light || '-'}${s.dark && c.dark ? ` / dark ${c.dark}` : ''}): ${c.use || ''}`); }
    L.push('', 'One primary action per screen uses brand. Status colours only for status. Text on a brand or brand-2 fill uses on-brand or on-brand-2.', '');
    if (s.contrast?.length) L.push(`Low contrast (below 4.5:1, large text only): ${s.contrast.map((c) => `${c.text} on ${c.on}${c.mode === 'dark' ? ' in dark' : ''} ${c.ratio}:1`).join(', ')}.`, '');
  } else L.push('Keep the colours the project uses now. Do not add new ones; name a role here before using a new colour.', '');
  L.push('## Typography', '', `Sizes: ${Object.entries(tr).map(([k, v]) => `${k} ${v}`).join(', ')} (px). No other sizes.`, `Headings: ${s.type.heading}, weight ${s.type.heading_weight}. Text: ${s.type.body}.`, ...(s.type.latinHeading ? [`${firstFam(s.type.heading)} has no Chinese, Japanese or Korean characters: those use the fallback fonts after it, so the heading font mainly changes Latin letters and numbers.`] : []), '');
  L.push('## Layout', '', `${s.spacing.grid}px grid. Spacing: ${s.spacing.scale.join(', ')} (px). No other values for padding, gaps or margins.`, '');
  L.push('## Elevation & Depth', '', `Shadows: small ${s.shadow.sm} (cards), medium ${s.shadow.md} (menus, dialogs). Focus ring ${s.focus.width}px ${s.focus.color}, offset ${s.focus.offset}px. Overlay behind dialogs: ${s.overlay.light}${s.dark ? ` (dark ${s.overlay.dark})` : ''}.`, '');
  L.push('## Shapes', '', `Corner style: ${s.radius.style}. Levels: small ${s.radius.levels.small}, medium ${s.radius.levels.medium}, large ${s.radius.levels.large}, full (round).`, '', Object.entries(s.radius.map).map(([k, v]) => `${k} ${v}`).join(', ') + '.', '');
  const lib = s.icons.library === 'lineandstone' ? 'LINE & STONE icons (if the project does not have the icon files yet, keep its current icons)' : s.icons.library === 'current' ? 'the icon set this project already uses' : `${s.icons.library} icons`;
  L.push('## Components', '', 'The components in the front matter are the reference: copy their values for anything similar.', '', `Icons: only ${lib}, ${s.icons.size}px, ${s.icons.stroke}px stroke, colour follows the text next to it. One icon set in the whole app. Icon-only buttons get an accessible label.`, '');
  L.push("## Do's and Don'ts", '', '- Do use the colour roles, the spacing list, the corner levels and the type sizes above.', '- Don\'t write raw colour values in screens.', '- Don\'t use spacing, corner or text sizes outside the lists above.', '- Don\'t add a second icon set or hand-drawn icons.', '');
  if (platforms?.length) L.push('## Theme files', '', ...platforms.map((p) => `- ${p}`), '');
  return L.join('\n');
}

const dim = (v) => ({ value: v, unit: 'px' });
const colourValue = (h) => { const x = h.replace('#', ''); const f = x.length === 3 ? x.split('').map((c) => c + c).join('') : x.slice(0, 6); return { colorSpace: 'srgb', components: [0, 2, 4].map((i) => Math.round((parseInt(f.slice(i, i + 2), 16) / 255) * 1000) / 1000), hex: '#' + f }; };
export function dtcg(s, mode = 'light') {
  const t = { $description: `${MARK}: design tokens written by Picker by LINE & STONE (DTCG format${mode === 'dark' ? ', dark colours' : ''}).` };
  t.color = {}; for (const n of roleNames(s)) { const v = s.colours[n][mode]; if (v) t.color[n] = { $type: 'color', $value: colourValue(v), ...(s.colours[n].use ? { $description: s.colours[n].use } : {}) }; }
  if (mode === 'dark') return t;
  t.spacing = Object.fromEntries(s.spacing.scale.map((v, i) => [spaceName(i), { $type: 'dimension', $value: dim(v) }]));
  t.radius = Object.fromEntries(Object.entries(s.radius.levels).map(([k, v]) => [k, { $type: 'dimension', $value: dim(v) }]));
  t['font-size'] = Object.fromEntries(Object.entries(typeRoles(s)).map(([k, v]) => [k, { $type: 'dimension', $value: dim(v) }]));
  t['font-family'] = { heading: { $type: 'fontFamily', $value: s.type.heading.split(',').map((x) => x.trim().replace(/^"|"$/g, '')) }, body: { $type: 'fontFamily', $value: s.type.body.split(',').map((x) => x.trim().replace(/^"|"$/g, '')) } };
  t.icon = { size: { $type: 'dimension', $value: dim(s.icons.size) }, stroke: { $type: 'dimension', $value: dim(s.icons.stroke) } };
  return t;
}

export function css(s) {
  const L = [`/* ${MARK}: theme variables written by Picker by LINE & STONE from DESIGN.md */`, ':root {'];
  for (const n of roleNames(s)) if (s.colours[n].light) L.push(`  --color-${n}: ${s.colours[n].light};`);
  s.spacing.scale.forEach((v, i) => L.push(`  --space-${i + 1}: ${v}px;`));
  for (const [k, v] of Object.entries(s.radius.levels)) L.push(`  --radius-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(typeRoles(s))) L.push(`  --text-${k}: ${v}px;`);
  L.push(`  --font-heading: ${s.type.heading};`, `  --font-body: ${s.type.body};`, `  --shadow-sm: ${s.shadow.sm};`, `  --shadow-md: ${s.shadow.md};`, `  --icon-size: ${s.icons.size}px;`, `  --icon-stroke: ${s.icons.stroke};`, `  --overlay: ${s.overlay.light};`, '}');
  if (s.dark) {
    const d = roleNames(s).filter((n) => s.colours[n].dark).map((n) => `  --color-${n}: ${s.colours[n].dark};`);
    L.push('@media (prefers-color-scheme: dark) {', '  :root:not(.light) {', ...d.map((x) => '  ' + x), `    --overlay: ${s.overlay.dark};`, '  }', '}', '.dark {', ...d, `  --overlay: ${s.overlay.dark};`, '}');
  }
  return L.join('\n') + '\n';
}

export function tailwind(s) {
  // Real values in @theme (a var() pointing at the same name would refer to itself). theme.css sits
  // outside Tailwind's layers, so its dark values win in dark mode. Spacing keeps Tailwind's own numbers (4px steps):
  // the allowed steps are listed below rather than redefined, so existing p-4 / gap-6 classes do not change size.
  const steps = s.spacing.scale.filter((v) => v % 4 === 0).map((v) => v / 4);
  const L = [`/* ${MARK}: Tailwind v4 theme written by Picker by LINE & STONE. Import it after tailwindcss: @import "./design/tailwind.css"; */`,
    `/* Spacing: use only these Tailwind steps (p-, m-, gap-): ${steps.join(', ')} (= ${s.spacing.scale.join(', ')}px). */`, '@import "./theme.css";', '@theme {'];
  for (const n of roleNames(s)) if (s.colours[n].light) L.push(`  --color-${n}: ${s.colours[n].light};`);
  for (const [k, v] of Object.entries(s.radius.levels)) L.push(`  --radius-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(typeRoles(s))) L.push(`  --text-${k}: ${v}px;`);
  L.push(`  --font-heading: ${s.type.heading};`, `  --font-body: ${s.type.body};`, '}');
  return L.join('\n') + '\n';
}

const camel = (n) => n.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const swiftColour = (h) => { const c = colourValue(h).components; return `Color(red: ${c[0]}, green: ${c[1]}, blue: ${c[2]})`; };
const firstFont = (f) => f.split(',')[0].trim().replace(/^"|"$/g, '');
export function swift(s) {
  const L = [`// ${MARK}: SwiftUI theme written by Picker by LINE & STONE from DESIGN.md. Use these names, not Color(...) or .system(size:) literals.`, 'import SwiftUI', '', 'enum Theme {', '  enum Colors {'];
  for (const n of roleNames(s)) { const c = s.colours[n]; L.push(`    static let ${camel(n)} = ${c.dark && c.light ? `Color(light: ${swiftColour(c.light)}, dark: ${swiftColour(c.dark)})` : swiftColour(c.light || c.dark)}`); }
  L.push('  }', '  enum Space {', ...s.spacing.scale.map((v, i) => `    static let s${i + 1}: CGFloat = ${v}`), '  }', '  enum Radius {', ...['small', 'medium', 'large'].map((k) => `    static let ${k}: CGFloat = ${s.radius.levels[k]}`), '  }', '  enum Text {');
  const hf = firstFont(s.type.heading), bf = firstFont(s.type.body), sys = (f) => /system|sans-serif|^-apple/i.test(f);
  for (const [k, v] of Object.entries(typeRoles(s))) { const head = ['heading', 'title', 'display'].includes(k), f = head ? hf : bf; L.push(`    static let ${k}: Font = ${sys(f) ? `.system(size: ${v}${head ? ', weight: .semibold' : ''})` : `.custom("${f}", size: ${v})`}`); }
  L.push('  }', `  static let iconSize: CGFloat = ${s.icons.size}`, '}', '');
  if (roleNames(s).some((n) => s.colours[n].dark && s.colours[n].light)) L.push('extension Color {', '  init(light: Color, dark: Color) {', '    self.init(UIColor { $0.userInterfaceStyle == .dark ? UIColor(dark) : UIColor(light) })', '  }', '}', '');
  return L.join('\n');
}
export function compose(s) {
  const L = [`// ${MARK}: Jetpack Compose theme written by Picker by LINE & STONE from DESIGN.md.`, 'package design', '', 'import androidx.compose.ui.graphics.Color', 'import androidx.compose.ui.unit.dp', 'import androidx.compose.ui.unit.sp', '', 'object LightColors {'];
  const kt = (h) => `Color(0xFF${h.replace('#', '').slice(0, 6).toUpperCase()})`;
  for (const n of roleNames(s)) if (s.colours[n].light) L.push(`    val ${camel(n)} = ${kt(s.colours[n].light)}`);
  L.push('}');
  if (s.dark) { L.push('', 'object DarkColors {'); for (const n of roleNames(s)) if (s.colours[n].dark) L.push(`    val ${camel(n)} = ${kt(s.colours[n].dark)}`); L.push('}'); }
  L.push('', 'object Space {', ...s.spacing.scale.map((v, i) => `    val s${i + 1} = ${v}.dp`), '}', '', 'object Radius {', ...['small', 'medium', 'large'].map((k) => `    val ${k} = ${s.radius.levels[k]}.dp`), '}', '', 'object TextSize {', ...Object.entries(typeRoles(s)).map(([k, v]) => `    val ${k} = ${v}.sp`), '}', '', `val IconSize = ${s.icons.size}.dp`, '');
  return L.join('\n');
}
export function agentRules(s) {
  const tr = typeRoles(s);
  return [`<!-- ${MARK} -->`, '## Design', '', 'Follow DESIGN.md for every UI change (colours by role, spacing, corners, type, icons).', `- Colours: only the roles in DESIGN.md${roleNames(s).length ? ` (${roleNames(s).join(', ')})` : ''}; no raw colour values.`, `- Spacing: ${s.spacing.scale.join(', ')}. Corners: ${s.radius.style} (small ${s.radius.levels.small}, medium ${s.radius.levels.medium}, large ${s.radius.levels.large}). Text: ${Object.values(tr).join(', ')}.`, `- Icons: only ${s.icons.library === 'lineandstone' ? 'LINE & STONE (use Picker to find and add them)' : s.icons.library === 'current' ? 'the icon set this project already uses' : s.icons.library}, ${s.icons.size}px, stroke ${s.icons.stroke}.`, `<!-- /${MARK} -->`, ''].join('\n');
}

// Which platforms the project has (by its files), so only the theme files it can use are written.
export function platformsOf(root) {
  const has = (f) => existsSync(join(root, f)); let names = []; try { names = readdirSync(root); } catch {}
  const p = new Set();
  if (has('package.json') || names.some((n) => /\.(html|css)$/.test(n))) p.add('web');
  if (has('Package.swift') || names.some((n) => /\.xcodeproj$|\.xcworkspace$/.test(n))) p.add('ios');
  if (has('build.gradle') || has('build.gradle.kts') || has('settings.gradle') || has('settings.gradle.kts')) p.add('android');
  return [...p];
}
const deps = (dir) => { try { const j = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); return { ...j.dependencies, ...j.devDependencies }; } catch { return {}; } };
// the folder itself and its parents up to the repository or workspace root (a monorepo often keeps tailwind at the root)
const upward = (root) => { const out = []; let d = root; for (let i = 0; i < 6; i++) { out.push(d); if (existsSync(join(d, '.git')) || isWorkspaceRoot(d)) break; const up = dirname(d); if (up === d) break; d = up; } return out; };
const usesTailwind = (root) => upward(root).some((d) => !!deps(d).tailwindcss);
const usesUno = (root) => upward(root).some((d) => !!deps(d).unocss);
// A monorepo root: pnpm/npm/yarn workspaces, turbo, nx or lerna. Returns its app packages (folders with a package.json).
export function isWorkspaceRoot(root) {
  if (['pnpm-workspace.yaml', 'turbo.json', 'nx.json', 'lerna.json'].some((f) => existsSync(join(root, f)))) return true;
  try { return !!JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).workspaces; } catch { return false; }
}
export function workspaceApps(root) {
  if (!isWorkspaceRoot(root)) return [];
  const out = [];
  for (const g of ['apps', 'packages', 'examples']) { let names = []; try { names = readdirSync(join(root, g)); } catch { continue; }
    for (const n of names) if (existsSync(join(root, g, n, 'package.json')) && (g === 'apps' || existsSync(join(root, g, n, 'src')))) out.push(`${g}/${n}`); }
  return out.slice(0, 12);
}

// Write the spec into the project. Files already there that Picker did not write are not overwritten without confirm.
export function saveStyle(a = {}) {
  const root = resolve(a.path || process.cwd());
  const s = buildSpec(a); if (s.error) return s;
  const plats = Array.isArray(a.platforms) && a.platforms.length ? a.platforms : platformsOf(root);
  const out = [['design/tokens.json', JSON.stringify(dtcg(s), null, 2) + '\n']];
  if (s.dark) out.push(['design/tokens.dark.json', JSON.stringify(dtcg(s, 'dark'), null, 2) + '\n']);
  if (plats.includes('web') || !plats.length) { out.push(['design/theme.css', css(s)]); if (usesTailwind(root) || a.tailwind) out.push(['design/tailwind.css', tailwind(s)]); }
  if (plats.includes('ios')) out.push(['design/Theme.swift', swift(s)]);
  if (plats.includes('android')) out.push(['design/Theme.kt', compose(s)]);
  out.unshift(['DESIGN.md', designMd(s, out.map(([f]) => f).filter((f) => f !== 'design/tokens.json' && f !== 'design/tokens.dark.json'))]);
  const theirs = out.filter(([f]) => existsSync(join(root, f)) && !readFileSync(join(root, f), 'utf8').includes(MARK)).map(([f]) => f);
  if (theirs.length && !a.confirm) return { ask: `${theirs.join(', ')} already exist${theirs.length === 1 ? 's' : ''} and Picker did not write ${theirs.length === 1 ? 'it' : 'them'}. Replace ${theirs.length === 1 ? 'it' : 'them'}?`, next: 'Ask the user once. On yes call save_style again with the same answers and confirm: true.' };
  for (const [f, text] of out) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); }
  // the rules section in the files the user's AI reads (only the ones the project has; AGENTS.md if none)
  const ruleFiles = ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md'].filter((f) => existsSync(join(root, f)));
  const targets = ruleFiles.length ? ruleFiles : ['AGENTS.md'], block = agentRules(s), re = new RegExp(`<!-- ${MARK} -->[\\s\\S]*?<!-- /${MARK} -->\\n?`);
  for (const f of targets) { const p = join(root, f), prev = existsSync(p) ? readFileSync(p, 'utf8') : ''; writeFileSync(p, re.test(prev) ? prev.replace(re, block) : (prev ? prev.replace(/\n*$/, '\n\n') : '') + block); }
  const files = [...out.map(([f]) => f), ...targets.map((f) => `${f} (Design section)`)];
  const apps = workspaceApps(root);
  if (apps.length) s.notes.push(`This is a monorepo. The spec is saved once at the root for every package (${apps.join(', ')}); each app imports design/theme.css by a relative path. To give one app its own spec, save again with path set to that app.`);
  if ((plats.includes('web') || !plats.length) && usesUno(root) && !usesTailwind(root)) s.notes.push('This project uses UnoCSS: point its theme colours at the CSS variables in design/theme.css (for example brand: "var(--color-brand)").');
  return { summary: `Saved the style spec in this project: ${files.join(', ')}.`, files, notes: s.notes.length ? s.notes : undefined, spec: s,
    next: 'Tell the user in one or two lines what was saved and where. Offer once to show it on sample screens (preview_style). If the project does not use these theme files yet, offer to wire them in (import theme.css, add Theme.swift to the app target; on Android design/Theme.kt is outside the Gradle source set, so copy it into the app\'s theme package and change its package line, or point the existing theme at its values); do it only after they agree.' };
}

export { MARK, relative };
