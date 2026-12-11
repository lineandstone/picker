// Picker style spec core: answers -> one spec -> DESIGN.md (Google Stitch format), DTCG tokens and theme files.
// No file or network access, so the same code runs in Node and in the browser (the web tool).
export const MARK = 'picker:style';
export const SITE = 'https://lineandstoneco.com';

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
  'brand-ink': 'Links and brand-coloured text on surfaces',
  'brand-2-ink': 'brand-2 used as text on surfaces',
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
// roles a spec needs that the user (or the free base colours) did not give: worked out from text and surface, so the AI
// never has to invent a colour. Status colours are plain, readable defaults. Each derived role says so in its use.
const rgbOf = (h) => [1, 3, 5].map((i) => parseInt(hex(h).slice(i, i + 2), 16));
const toHex = (c) => '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase();
export const mix = (a, b, t) => { const x = rgbOf(a), y = rgbOf(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const STATUS = { success: ['#15803D', '#4ADE80'], warning: ['#A16207', '#FACC15'], danger: ['#B91C1C', '#F87171'], info: ['#1D4ED8', '#60A5FA'] };
function deriveRoles(s) {
  const c = s.colours; if (!c.text?.light || !c.surface?.light) return;
  const modes = c.text.dark && c.surface.dark ? ['light', 'dark'] : ['light'], made = [];
  const muted = (t, bg) => { for (let k = 0.55; k <= 0.95; k += 0.05) { const m = mix(bg, t, k); if (contrast(m, bg) >= 4.6) return m; } return t; };
  const steps = { 'surface-shade': 0.035, 'surface-raised': 0.07, border: 0.14 };
  const want = { 'text-muted': (m) => muted(c.text[m], c.surface[m]), ...Object.fromEntries(Object.entries(steps).map(([r, k]) => [r, (m) => mix(c.surface[m], c.text[m], k)])) };
  for (const [r, f] of Object.entries(want)) if (!c[r]) { c[r] = { use: `${ROLES[r]} (worked out from text and surface)`, derived: true }; for (const m of modes) c[r][m] = f(m); made.push(r); }
  for (const [r, [l, d]] of Object.entries(STATUS)) if (!c[r]) { c[r] = { use: `${ROLES[r]} (a plain default; change it if your product has its own)`, derived: true, light: l, ...(modes.includes('dark') ? { dark: d } : {}) }; made.push(r); }
  if (made.length) s.notes.push(`Added ${made.join(', ')}: worked out from your text and surface colours (status colours are plain defaults), so the AI never invents one.`);
}
// fonts: Latin fonts have no Chinese, Japanese or Korean glyphs; add the usual system fallbacks so those characters do not drop to a random font
const CJK = '"PingFang SC", "Hiragino Sans", "Noto Sans CJK SC", "Microsoft YaHei", sans-serif';
const CJK_RE = /PingFang|Hiragino|Noto Sans (CJK|SC|TC|JP|KR)|Source Han|YaHei|Heiti|Songti|Meiryo|Yu Gothic|Malgun|Apple SD Gothic/i;
const withCjk = (f) => (CJK_RE.test(f) ? f : `${String(f).replace(/,\s*(sans-serif|serif|system-ui)\s*$/i, '')}, ${CJK}`);
const latinOnly = (f) => !/^(system-ui|-apple-system|sans-serif|serif|ui-)/i.test(firstFam(f)) && !CJK_RE.test(firstFam(f));

export const LIBS = ['lineandstone', 'lucide', 'heroicons', 'tabler', 'phosphor', 'feather', 'material', 'sf-symbols', 'material-symbols'];

// ---------- answers -> one spec ----------
const hex = (v) => (typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v.trim()) ? v.trim().toLowerCase() : null);
const num = (v) => (Number.isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : null);
// BASE: the free base colours of every kit (data/kits-base.json). owned: the full kit's picker JSON when the user has it, else null.
export function buildSpecWith(a = {}, { BASE, owned = null }) {
  const base = a.kit ? BASE.kits.find((k) => k.id === a.kit) : null;
  if (a.kit && !base) return { error: `No LINE & STONE kit called "${a.kit}". Kits: ${BASE.kits.map((k) => k.id).join(', ')}.` };
  const K = (t) => owned ? owned.assets.find((x) => x.asset_type === t) : null;
  const cur = a.current || {};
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
  deriveRoles(s);
  checkContrast(s, owned ? new Set(Object.keys(s.colours)) : given);
  if (a.kit && !owned) s.notes.push(`Only the 4 main ${base.title} colours are free; the other roles and the dark set come with the full kit (${SITE}/picker/kits/).`);
  // icons
  const ic = a.icons || {}, kic = K('icon');
  s.icons = { library: ic.library ? String(ic.library).toLowerCase() : kic ? 'lineandstone' : 'current', size: num(ic.size) || kic?.size || 20, stroke: num(ic.stroke) || kic?.stroke || 1.5 };
  // spacing
  const sp = a.spacing || {}, ksp = K('spacing');
  const grid = [4, 8].includes(Number(sp.grid)) ? Number(sp.grid) : ksp?.grid || 4;
  s.spacing = { grid, scale: Array.isArray(sp.scale) && sp.scale.every(num) ? sp.scale.map(Number) : (!sp.grid && ksp ? ksp.scale : SPACING[grid]) };
  const keep = [...new Set([...(sp.keep || []), ...(cur.spacing_common || [])].map(Number).filter((v) => v >= 4 && v <= 96 && v % 2 === 0 && !s.spacing.scale.includes(v)))].slice(0, 2);
  if (keep.length) { s.spacing.scale = [...s.spacing.scale, ...keep].sort((x, y) => x - y); s.notes.push(`Kept ${keep.join(' and ')}px in the spacing list because the project uses ${keep.length === 1 ? 'it' : 'them'} a lot (page margins, card padding).`); }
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
  s.shadow = SHADOW[a.shadow || a.depth?.shadow] || ksh && { sm: ksh.sm, md: ksh.md } || (cur.shadow === 'none' ? SHADOW.flat : SHADOW.soft);
  s.focus = kfr ? { width: kfr.width, offset: kfr.offset, color: kfr.color } : { width: 2, offset: 2, color: 'brand' };
  s.overlay = kov ? { light: kov.light, dark: kov.dark } : { light: 'rgba(0,0,0,0.45)', dark: 'rgba(0,0,0,0.6)' };
  s.controlHeight = num(a.control_height) || num(K('control-height')?.value) || null;
  if (num(cur.control_height) && s.controlHeight && num(cur.control_height) !== s.controlHeight) cur._ch = num(cur.control_height);
  s.changes = changesFrom(s, cur);
  s.slug = String((a.name || (a.kit ? base.title : 'design')) + (a.kit && a.name ? '-' + base.title : '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  return s;
}
// what this spec changes in an existing project (from the values its AI reported), so nothing changes by surprise
export function changesFrom(s, cur = {}) {
  const out = [], C = s.colours, cc = cur.colours || {};
  const btn = hex(cur.button) || hex(cc.brand);
  if (btn && C.brand?.light && btn !== hex(C.brand.light)) out.push(`Primary buttons: ${btn} → ${C.brand.light} (brand).`);
  for (const r of ['text', 'surface', 'brand-2', 'border']) { const v = hex(cc[r]); if (v && C[r]?.light && v !== hex(C[r].light)) out.push(`${({ text: 'Text colour', surface: 'Page background', 'brand-2': 'Accent colour', border: 'Borders and dividers' })[r]} (${r}): ${v} → ${C[r].light}.`); }
  const card = num(cur.corners?.card), b = cur.corners?.button;
  if (card != null && card !== s.radius.levels[s.radius.map.card || 'large']) out.push(`Card corners: ${card}px → ${s.radius.levels[s.radius.map.card || 'large']}px.`);
  if (b != null) { const now = num(b) >= 100 || b === 'full' ? 'full' : `${num(b)}px`, next = s.radius.map.button === 'full' ? 'full' : `${s.radius.levels[s.radius.map.button || 'medium']}px`; if (now !== next) out.push(`Button corners: ${now} → ${next}.`); }
  { const moved = [...new Set((cur.spacing_common || []).map(Number))].filter((v) => v > 0 && !s.spacing.scale.includes(v)).sort((x, y) => x - y).map((v) => `${v} → ${s.spacing.scale.reduce((p, x) => (Math.abs(x - v) < Math.abs(p - v) || (Math.abs(x - v) === Math.abs(p - v) && x < p) ? x : p))}`); if (moved.length) out.push(`Spacing (px): ${moved.join(', ')}.`); }
  if (cur._ch) out.push(`Buttons and fields: ${cur._ch}px → ${s.controlHeight}px tall.`);
  if (cur.shadow === 'none' && s.shadow.sm !== 'none') out.push('Cards get a small shadow (the project uses borders only now).');
  if (cur.shadow && cur.shadow !== 'none' && s.shadow.sm === 'none') out.push('Shadows are removed (flat).');
  const fh = cur.font_heading, fb = cur.font_body;
  if (fh && firstFam(fh) !== firstFam(s.type.heading)) out.push(`Heading font: ${firstFam(fh)} → ${firstFam(s.type.heading)}.`);
  if (fb && firstFam(fb) !== firstFam(s.type.body)) out.push(`Text font: ${firstFam(fb)} → ${firstFam(s.type.body)}.`);
  return out;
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
// One style, three platforms. The brand (colours, corners, spacing, text sizes, icons) is shared; each platform keeps
// its own habits: unit, system font, control height and navigation patterns. forPlatform() turns the shared spec into
// the spec for one platform; `over` holds the few things a user changed for that platform only.
export const PLATFORMS = {
  web: { name: 'Web', unit: 'px', min: 0, toolkit: 'CSS / Tailwind', theme: 'design/theme.css' },
  ios: { name: 'iPhone (iOS)', unit: 'pt', min: 44, toolkit: 'SwiftUI', theme: 'design/Theme.swift', font: '-apple-system, "SF Pro Text", "PingFang SC", "Hiragino Sans", sans-serif', fontName: 'SF Pro (system font)',
    habits: ['Navigation: a large title on top-level screens, a tab bar at the bottom (2 to 5 tabs), push to go deeper, swipe back.', 'Sheets for tasks, alerts only to confirm; the main action sits at the bottom within thumb reach.', 'Touch targets are at least 44 pt, even when the icon is smaller.', 'Grouped lists for settings; separators use the border colour.', 'Text sizes are the defaults; let Dynamic Type scale them.'] },
  android: { name: 'Android', unit: 'dp', min: 48, toolkit: 'Jetpack Compose', theme: 'design/Theme.kt', font: 'Roboto, "Noto Sans CJK SC", "Noto Sans", sans-serif', fontName: 'Roboto (system font)',
    habits: ['Navigation: a top app bar, a navigation bar at the bottom (3 to 5 destinations), the system back gesture.', 'Dialogs for decisions, bottom sheets for options.', 'Touch targets are at least 48 dp.', 'Text sizes are sp and follow the user setting; spacing, corners and sizes are dp.'] },
};
const GENERIC = /^(inter|system-ui|-apple-system|sf pro|roboto|helvetica|arial|sans-serif|segoe ui|pingfang|noto sans)/i;
export function forPlatform(s, p = 'web', over = {}) {
  const P = PLATFORMS[p] || PLATFORMS.web, o = JSON.parse(JSON.stringify(s));
  o.platform = PLATFORMS[p] ? p : 'web';
  if (o.platform === 'web') { if (over.ch) o.controlHeight = over.ch; return o; }
  o.controlHeight = over.ch || Math.max(P.min, s.controlHeight || 0);
  const head = firstFam(s.type.heading), body = firstFam(s.type.body);
  o.fonts = { heading: 'system', body: 'system' };
  if (over.body === 'brand' && !GENERIC.test(body)) o.fonts.body = 'brand'; else o.type.body = P.font;
  if (GENERIC.test(head) || over.heading === 'system') o.type.heading = P.font; else o.fonts.heading = 'brand';
  o.type.latinHeading = o.fonts.heading === 'brand' && s.type.latinHeading;
  if (o.name) o.name = `${o.name} · ${P.name}`;
  if (o.slug) o.slug = `${o.slug}-${p}`;
  return o;
}
function platformSection(s) {
  const P = PLATFORMS[s.platform];
  if (!P || s.platform === 'web') return [];
  const brandFonts = [s.fonts?.heading === 'brand' && firstFam(s.type.heading), s.fonts?.body === 'brand' && firstFam(s.type.body)].filter(Boolean);
  const L = ['## Platform: ' + P.name, '',
    `This file is for the ${P.name} app. Colours, corners, spacing, text sizes and icons are the same on every platform; only the points below are ${P.name === 'Android' ? 'Android' : 'iOS'}-specific.`, '',
    `- Units: every size in this file is written in px; on ${P.name} read 1 px as 1 ${P.unit}${s.platform === 'android' ? ' (text sizes as sp)' : ''}.`,
    `- Fonts: ${P.fontName}${brandFonts.length ? `, except ${[...new Set(brandFonts)].join(' and ')} (bundle the font file with the app)` : ''}.`,
    `- Buttons and fields are ${s.controlHeight} ${P.unit} high.`,
    ...P.habits.map((h) => `- ${h}`), ''];
  if (s.platform === 'ios') L.push('## Using it in SwiftUI', '', 'The values are in design/Theme.swift. In screens use `Theme.Colors.brand`, `Theme.Space.s3`, `Theme.Radius.medium`, `Theme.Text.body` and `.frame(minHeight: Theme.controlHeight)`; never write `Color(red:…)`, `.system(size:)` or a raw number for spacing or corners.', '');
  else L.push('## Using it in Jetpack Compose', '', 'The values are in design/Theme.kt. Build the MaterialTheme colour scheme from `LightColors` / `DarkColors`, and in screens use `Space.s3`, `Radius.medium`, `TextSize.body` and `Modifier.heightIn(min = ControlHeight)`; never write `Color(0xFF…)` or a raw dp value in a screen.', '');
  return L;
}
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
  if (has('brand')) C.push(['button-primary', { backgroundColor: ref('brand'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}), rounded: q(`{rounded.${s.radius.map.button === 'full' ? 'full' : s.radius.map.button || 'medium'}}`), typography: q('{typography.body}'), ...(s.controlHeight ? { height: `${s.controlHeight}px` } : {}), padding: `${s.spacing.scale[2]}px` }]);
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
  if (s.changes?.length) L.push('Changes from the app as it is now (everything else stays):', '', ...s.changes.map((x) => `- ${x}`), '');
  L.push(...platformSection(s));
  L.push('## Colors', '');
  if (names.length) {
    L.push('Use the role, never a raw colour value in a screen.' + (s.dark ? ' Dark values are under colors.dark; every screen works in light and dark.' : ''), '');
    for (const n of names) { const c = s.colours[n]; L.push(`- **${n}** (${c.light || '-'}${s.dark && c.dark ? ` / dark ${c.dark}` : ''}): ${c.use || ''}`); }
    L.push('', 'One primary action per screen uses brand. Status colours only for status. Text on a brand or brand-2 fill uses on-brand or on-brand-2.', '');
    if (s.contrast?.length) L.push(`Low contrast (below 4.5:1, large text only): ${s.contrast.map((c) => `${c.text} on ${c.on}${c.mode === 'dark' ? ' in dark' : ''} ${c.ratio}:1`).join(', ')}.`, '');
  } else L.push('Keep the colours the project uses now. Do not add new ones; name a role here before using a new colour.', '');
  L.push('## Typography', '', `Sizes: ${Object.entries(tr).map(([k, v]) => `${k} ${v}`).join(', ')} (px). No other sizes.`, `Headings: ${s.type.heading}, weight ${s.type.heading_weight}. Text: ${s.type.body}.`, ...(s.type.latinHeading ? [`${firstFam(s.type.heading)} has no Chinese, Japanese or Korean characters: those use the fallback fonts after it, so the heading font mainly changes Latin letters and numbers.`] : []), '');
  L.push('## Layout', '', `${s.spacing.grid}px grid. Spacing: ${s.spacing.scale.join(', ')} (px). No other values for padding, gaps or margins. A value that is not in the list: use the nearest one; exactly halfway, use the smaller.`, '');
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
  if (s.controlHeight) t['control-height'] = { $type: 'dimension', $value: dim(s.controlHeight) };
  return t;
}

// Corner each component uses, as a number (full = 999 so it stays round at any size).
const COMP = ['button', 'input', 'card', 'tag', 'dialog', 'avatar'];
const compRadius = (s, c) => { const lv = s.radius.map?.[c] || 'medium'; return lv === 'full' ? 999 : s.radius.levels[lv] ?? s.radius.levels.medium; };
// First shadow of a CSS box-shadow, for platforms that take offset / blur / opacity.
const shadowOf = (v) => { if (!v || v === 'none') return { y: 0, blur: 0, alpha: 0 }; const n = (String(v).match(/-?\d*\.?\d+px|(?<![\w.])0(?=\s)/g) || []).map((x) => parseFloat(x)); const al = String(v).match(/rgba?\([^)]*,\s*([\d.]+)\)/); return { y: n[1] || 0, blur: n[2] || 0, alpha: al ? parseFloat(al[1]) : 0.15 }; };
export function css(s) {
  const L = [`/* ${MARK}: theme variables written by Picker by LINE & STONE from DESIGN.md */`, ':root {'];
  for (const n of roleNames(s)) if (s.colours[n].light) L.push(`  --color-${n}: ${s.colours[n].light};`);
  s.spacing.scale.forEach((v, i) => L.push(`  --space-${i + 1}: ${v}px;`));
  for (const [k, v] of Object.entries(s.radius.levels)) L.push(`  --radius-${k}: ${v}px;`);
  for (const [k, v] of Object.entries(typeRoles(s))) L.push(`  --text-${k}: ${v}px;`);
  for (const c of COMP) L.push(`  --radius-${c}: ${compRadius(s, c)}px;`);
  L.push(`  --font-heading: ${s.type.heading};`, `  --font-heading-weight: ${s.type.heading_weight};`, `  --font-body: ${s.type.body};`, `  --shadow-sm: ${s.shadow.sm};`, `  --shadow-md: ${s.shadow.md};`, `  --icon-size: ${s.icons.size}px;`, `  --icon-stroke: ${s.icons.stroke};`, `  --overlay: ${s.overlay.light};`, ...(s.controlHeight ? [`  --control-height: ${s.controlHeight}px;`] : []), '}');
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
  L.push('  }', '  enum Space {', ...s.spacing.scale.map((v, i) => `    static let s${i + 1}: CGFloat = ${v}`), '  }', '  enum Radius {', ...['small', 'medium', 'large'].map((k) => `    static let ${k}: CGFloat = ${s.radius.levels[k]}`), ...COMP.map((c) => `    static let ${c}: CGFloat = ${compRadius(s, c)}`), '  }', '  enum Shadow {', ...['sm', 'md'].map((k) => { const x = shadowOf(s.shadow[k]); return `    static let ${k} = (color: Color.black.opacity(${x.alpha}), radius: CGFloat(${x.blur / 2}), y: CGFloat(${x.y}))`; }), '  }', '  enum Text {');
  const hf = firstFont(s.type.heading), bf = firstFont(s.type.body), sys = (f) => /system|sans-serif|^-apple/i.test(f);
  for (const [k, v] of Object.entries(typeRoles(s))) { const head = ['heading', 'title', 'display'].includes(k), f = head ? hf : bf; const w = head ? ({ 400: '.regular', 500: '.medium', 600: '.semibold', 700: '.bold', 800: '.heavy' })[s.type.heading_weight] || '.semibold' : null; L.push(`    static let ${k}: Font = ${sys(f) ? `.system(size: ${v}${w ? `, weight: ${w}` : ''})` : `.custom("${f}", size: ${v})${w ? `.weight(${w})` : ''}`}`); }
  L.push('  }', `  static let iconSize: CGFloat = ${s.icons.size}`, `  static let iconStroke: CGFloat = ${s.icons.stroke}`, `  static let controlHeight: CGFloat = ${s.controlHeight || 44}`, '}', '');
  if (roleNames(s).some((n) => s.colours[n].dark && s.colours[n].light)) L.push('extension Color {', '  init(light: Color, dark: Color) {', '    self.init(UIColor { $0.userInterfaceStyle == .dark ? UIColor(dark) : UIColor(light) })', '  }', '}', '');
  return L.join('\n');
}
export function compose(s) {
  const L = [`// ${MARK}: Jetpack Compose theme written by Picker by LINE & STONE from DESIGN.md.`, 'package design', '', 'import androidx.compose.ui.graphics.Color', 'import androidx.compose.ui.unit.dp', 'import androidx.compose.ui.unit.sp', '', 'object LightColors {'];
  const kt = (h) => `Color(0xFF${h.replace('#', '').slice(0, 6).toUpperCase()})`;
  for (const n of roleNames(s)) if (s.colours[n].light) L.push(`    val ${camel(n)} = ${kt(s.colours[n].light)}`);
  L.push('}');
  if (s.dark) { L.push('', 'object DarkColors {'); for (const n of roleNames(s)) if (s.colours[n].dark) L.push(`    val ${camel(n)} = ${kt(s.colours[n].dark)}`); L.push('}'); }
  L.push('', 'object Space {', ...s.spacing.scale.map((v, i) => `    val s${i + 1} = ${v}.dp`), '}', '', 'object Radius {', ...['small', 'medium', 'large'].map((k) => `    val ${k} = ${s.radius.levels[k]}.dp`), ...COMP.map((c) => `    val ${c} = ${compRadius(s, c)}.dp`), '}', '', '// Shadows: offset y and blur in dp, colour alpha. Use with Modifier.shadow or a custom drop shadow.', 'object Shadow {', ...['sm', 'md'].map((k) => { const x = shadowOf(s.shadow[k]); return `    val ${k}Y = ${x.y}.dp; val ${k}Blur = ${x.blur}.dp; val ${k}Alpha = ${x.alpha}f`; }), '}', '', 'object TextSize {', ...Object.entries(typeRoles(s)).map(([k, v]) => `    val ${k} = ${v}.sp`), '}', '', `val IconSize = ${s.icons.size}.dp`, `val IconStroke = ${s.icons.stroke}.dp`, `val HeadingWeight = androidx.compose.ui.text.font.FontWeight(${s.type.heading_weight})`, `val ControlHeight = ${s.controlHeight || 48}.dp`, '');
  return L.join('\n');
}
// What "Copy for your AI" puts on the clipboard. A project that already has a DESIGN.md keeps it: the new spec is saved
// next to it under its own name, so the user can compare and choose, and nothing is overwritten without a yes.
// What "Copy for your AI" puts on the clipboard. Tested 12-11: a spec that only *describes* changes can be saved and
// never applied (the founder's AI kept the old buttons and background). So for an existing app the prompt lists the
// visible changes up front, tells the AI to apply each one to every screen, and to report back change by change.
const applyList = (list) => (list.length ? `\n\nWhat must look different when you are done (change each one on every screen where it appears; leave everything else as it is):\n${list.map((x) => `- ${x}`).join('\n')}` : '');
export function handoff(s, { existing = false, files = [] } = {}) {
  const f = `DESIGN-${s.slug}.md`, have = files.length ? ` The theme files (${files.join(', ')}) come with it; save them under design/.` : '';
  const changes = (s.changes || []).filter((x) => !/^Added |worked out/.test(x));
  const steps = existing
    ? [`Save the spec below as ${f} in the project root.${have}`,
      'If there is already a DESIGN.md or another DESIGN-*.md: tell me in two or three lines how they differ and ask which one to use. Once I say to use this one (or if there is no other spec), copy it to DESIGN.md.',
      'Apply it: update the theme (CSS variables, Tailwind config, Theme.swift / Theme.kt, or the design tool\'s styles), then every screen that uses those values. Saving the file is not enough; the screens must change.',
      changes.length ? 'Then go through the list "What must look different" below, one item at a time, and tell me for each item which screens now show it. If an item could not be applied, say why.' : 'Then tell me which screens changed.',
      'Do not redesign anything that is not on the list.']
    : [`Save the spec below as ${f} in the project root, and copy it to DESIGN.md if there is none yet.${have}`, 'Create the theme from it (CSS variables, Tailwind theme, or the SwiftUI / Compose theme) before building any screen.', 'Follow it for every screen you build.'];
  return `Here is a design spec for this project, set in Picker by LINE & STONE.\n\n${steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}${existing ? applyList(changes) : ''}\n\n----- ${f} -----\n${designMd(s, files, { tokens: files.some((x) => /tokens/.test(x)) ? 'design/tokens.json' : null })}`;
}
// Several platforms: one DESIGN file per platform, all from the same brand style.
export function handoffMany(list, { existing = false } = {}) {
  if (list.length === 1) return handoff(list[0], { existing });
  const names = list.map((s) => `DESIGN-${s.slug}.md for ${PLATFORMS[s.platform]?.name || 'Web'}`);
  const changes = [...new Set(list.flatMap((s) => s.changes || []))].filter((x) => !/^Added |worked out/.test(x));
  const steps = [`These are ${list.length} specs for the same product, one per platform: ${names.join(', ')}. They share one brand style; each has its own units, fonts, control height and platform habits.`,
    'Save each file in the root of that platform\'s app (in a single repository, save them all in the root). If a DESIGN.md or DESIGN-*.md is already there: tell me in two or three lines how they differ and ask which one to use.',
    existing ? 'Once I say to use these, apply them: update each app\'s theme (CSS variables or Tailwind config, Theme.swift, Theme.kt), then every screen that uses those values. Saving the files is not enough; the screens must change. Then go through "What must look different" below one item at a time and tell me, per platform, which screens now show it. Do not redesign anything else.' : 'Create each app\'s theme from its spec (CSS variables or Tailwind, Theme.swift, Theme.kt) before building any screen, and follow it for every screen.'];
  return `Here are design specs for this project, set in Picker by LINE & STONE.\n\n${steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}${existing ? applyList(changes) : ''}\n\n` + list.map((s) => `----- DESIGN-${s.slug}.md -----\n${designMd(s, [PLATFORMS[s.platform]?.theme || 'design/theme.css'], { tokens: null })}`).join('\n\n');
}
export function agentRules(s) {
  const tr = typeRoles(s);
  return [`<!-- ${MARK} -->`, '## Design', '', 'Follow DESIGN.md for every UI change (colours by role, spacing, corners, type, icons).', `- Colours: only the roles in DESIGN.md${roleNames(s).length ? ` (${roleNames(s).join(', ')})` : ''}; no raw colour values.`, `- Spacing: ${s.spacing.scale.join(', ')}. Corners: ${s.radius.style} (small ${s.radius.levels.small}, medium ${s.radius.levels.medium}, large ${s.radius.levels.large}). Text: ${Object.values(tr).join(', ')}.`, `- Icons: only ${s.icons.library === 'lineandstone' ? 'LINE & STONE (use Picker to find and add them)' : s.icons.library === 'current' ? 'the icon set this project already uses' : s.icons.library}, ${s.icons.size}px, stroke ${s.icons.stroke}.`, `<!-- /${MARK} -->`, ''].join('\n');
}

