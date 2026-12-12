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
// ---------- controls: every button, field, choice, tab and overlay follows one shape (founder 12-11: a kit comes with the full token set) ----------
// btn2: how a secondary button looks; field: outline box, filled box or a line under the text; tabs: underline, pill or segmented;
// motion: how fast things move. A kit sets these; without a kit the defaults below are used. weight = button text weight.
export const CONTROLS = { btn2: ['outline', 'soft'], field: ['outline', 'filled', 'line'], tabs: ['line', 'pill', 'seg'], motion: ['quick', 'calm', 'bouncy'] };
export const CONTROL_BASE = { btn2: 'outline', weight: 600, field: 'outline', tabs: 'line', motion: 'quick' };
export const MOTION = { quick: { fast: 100, base: 160, ease: [0.2, 0, 0, 1] }, calm: { fast: 140, base: 240, ease: [0.4, 0, 0.2, 1] }, bouncy: { fast: 120, base: 260, ease: [0.34, 1.4, 0.64, 1] } };
const STATE = { hover: 0.08, pressed: 0.14, disabled: 0.45 };
// sizes of the small controls per platform (iPhone and Android: the system control's own size)
export const CTRL_SIZE = { web: { check: 18, swW: 40, swH: 24, avatar: 32 }, ios: { check: 22, swW: 51, swH: 31, avatar: 36 }, android: { check: 18, swW: 52, swH: 32, avatar: 40 } };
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
  'brand-hover': 'Primary button on hover',
  'brand-pressed': 'Primary button while pressed',
  'brand-soft': 'Soft brand fill: secondary buttons, selected chips and tabs, avatars',
  'on-brand-soft': 'Text and icons on a brand-soft fill',
  'border-strong': 'Outlines of checkboxes, radios, the off switch and a hovered field',
  'on-danger': 'Text on a danger fill',
  'danger-hover': 'Danger button on hover',
  'success-soft': 'Light success background (notices, paid tags)',
  'warning-soft': 'Light warning background',
  'danger-soft': 'Light danger background (error notices, danger zones)',
  'info-soft': 'Light info background',
  'on-success-soft': 'Text on a light success background',
  'on-warning-soft': 'Text on a light warning background',
  'on-danger-soft': 'Text on a light danger background',
  'on-info-soft': 'Text on a light info background',
};
// ---------- contrast (WCAG 2) ----------
const lum = (h) => { const x = hex(h).slice(1); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((a, c, i) => a + c * [0.2126, 0.7152, 0.0722][i], 0); };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return Math.round(((x + 0.05) / (y + 0.05)) * 10) / 10; };
const bestInk = (bg, inks) => inks.filter(Boolean).reduce((best, c) => (contrast(c, bg) > contrast(best, bg) ? c : best));
// text roles that sit on a fill; each pair is checked in light and in dark
const PAIRS = [['text', 'surface'], ['text', 'surface-shade'], ['text', 'surface-raised'], ['text-muted', 'surface'], ['text-muted', 'surface-shade'], ['on-brand', 'brand'], ['on-brand-2', 'brand-2'], ['brand-ink', 'surface'], ['brand-2-ink', 'surface'], ['success', 'surface'], ['warning', 'surface'], ['danger', 'surface'], ['info', 'surface'], ['on-danger', 'danger'], ['on-brand-soft', 'brand-soft']];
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
// colours the controls need, worked out from brand, text and surface so the AI never mixes its own hover or soft colours.
// c: one mode's colours by role ({ brand, surface, text, danger, 'brand-ink' }); the web tool's preview uses the same function.
export function controlColours(c, mode = 'light') {
  if (!c.brand || !c.surface || !c.text) return {};
  const up = (v) => v.toUpperCase(), dk = mode === 'dark';
  const until = (from, to, ok) => { for (let k = 0; k <= 1.0001; k += 0.05) { const v = mix(from, to, k); if (ok(v)) return v; } return to; };
  const o = {
    'brand-hover': mix(c.brand, dk ? '#FFFFFF' : '#000000', 0.1),
    'brand-pressed': mix(c.brand, dk ? '#FFFFFF' : '#000000', 0.2),
    'brand-soft': mix(c.surface, c.brand, dk ? 0.2 : 0.12),
    'border-strong': until(mix(c.surface, c.text, 0.3), c.text, (v) => [c.surface, c['surface-shade'], c['surface-raised']].filter(Boolean).every((x) => contrast(v, x) >= 3)),
  };
  const ink = c['brand-ink'] || c.brand;
  o['on-brand-soft'] = contrast(ink, o['brand-soft']) >= 4.5 ? ink : until(ink, c.text, (v) => contrast(v, o['brand-soft']) >= 4.5);
  if (c.danger) { o['on-danger'] = bestInk(c.danger, ['#ffffff', '#111111']); o['danger-hover'] = mix(c.danger, dk ? '#000000' : '#000000', 0.18); }
  // 12-11 scenario tests: pale red / green notices and tags had no kit colour to go to and turned grey; each status gets a light
  // background and a readable text colour on it
  for (const st of ['success', 'warning', 'danger', 'info']) if (c[st]) { const sf = mix(c.surface, c[st], dk ? 0.28 : 0.2); o[st + '-soft'] = sf; o['on-' + st + '-soft'] = contrast(c[st], sf) >= 4.5 ? c[st] : until(c[st], c.text, (v) => contrast(v, sf) >= 4.5); }
  for (const k in o) o[k] = up(o[k]);
  return o;
}
function controlRoles(s) {
  const c = s.colours; if (!c.brand || !c.surface || !c.text) return;
  const modes = ['light', 'dark'].filter((m) => c.brand[m] && c.surface[m] && c.text[m]);
  const per = Object.fromEntries(modes.map((m) => [m, controlColours(Object.fromEntries(Object.entries(c).filter(([, v]) => v[m]).map(([r, v]) => [r, v[m]])), m)]));
  for (const r of ['brand-hover', 'brand-pressed', 'brand-soft', 'on-brand-soft', 'border-strong', 'on-danger', 'danger-hover', 'success-soft', 'warning-soft', 'danger-soft', 'info-soft', 'on-success-soft', 'on-warning-soft', 'on-danger-soft', 'on-info-soft']) {
    if (c[r]) continue; const o = { use: `${ROLES[r]} (worked out)`, derived: true };
    for (const m of modes) if (per[m][r]) o[m] = per[m][r];
    if (o.light || o.dark) c[r] = o;
  }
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
  if (a.colourNote) s.colourNote = a.colourNote;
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
  controlRoles(s);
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
  const kc = K('controls') || {}, ac = a.controls || {};
  s.controls = { ...CONTROL_BASE };
  for (const src of [kc, ac]) for (const [k, v] of Object.entries(src)) if (k === 'weight' ? [400, 500, 600, 700, 800].includes(Number(v)) : CONTROLS[k]?.includes(v)) s.controls[k] = k === 'weight' ? Number(v) : v;
  s.motion = MOTION[s.controls.motion]; s.state = { ...STATE }; s.size = { ...CTRL_SIZE.web };
  s.controlHeight = num(a.control_height) || num(K('control-height')?.value) || null;
  if (num(cur.control_height) && s.controlHeight && num(cur.control_height) !== s.controlHeight) cur._ch = num(cur.control_height);
  s.changes = changesFrom(s, cur);
  s.slug = String((a.name || (a.kit ? base.title : 'design')) + (a.kit && a.name ? '-' + base.title : '')).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'design';
  return s;
}
// a heading font the AI's tool may not have, and the characters it does not cover (12-11: New York did nothing in a Chinese app)
function fontNote(f) {
  const n = firstFam(f), serif = /New York|serif|Newsreader|Lora|Playfair|Fraunces|Georgia|Times|Garamond|Merriweather/i.test(n) && !/sans/i.test(n); // first family only: 'Inter, sans-serif' is not a serif (12-11 scenario test)
  const apple = /New York/i.test(n) ? " (Apple's built-in serif: Font.system(design: .serif) in SwiftUI; in Figma, on the web or elsewhere where it is missing, use Source Serif 4)" : /SF Pro Rounded/i.test(n) ? ' (Apple\'s built-in rounded face: Font.system(design: .rounded); where it is missing, use Nunito)' : '';
  return `${apple}. Headings in Chinese, Japanese or Korean need a matching font too, or they will not change: ${serif ? 'Songti SC on Apple, Noto Serif SC / JP / KR elsewhere' : 'PingFang SC on Apple, Noto Sans SC / JP / KR elsewhere'}${/SF Pro|apple-system|New York/i.test(n) ? '. Figma has no SF Pro or PingFang unless they are installed: there, use Inter and Noto Sans SC for the drawings; the app itself uses the system fonts' : ''}`;
}
// what this spec changes in an existing project (from the values its AI reported), so nothing changes by surprise
export function changesFrom(s, cur = {}) {
  const out = [], C = s.colours, cc = cur.colours || {};
  // Colours are listed as old value → new value, everywhere the old value is used. Tested 12-11 (同频, iPhone): written as
  // "Primary buttons: old → new" plus "leave everything else", the AI changed only the sign-up button; the same green stayed on
  // tags, selected chips and the profile card. Design files often have colours typed in with no variable, so say that too.
  const btn = hex(cur.button) || hex(cc.brand), seen = new Set(), pairs = [];
  // 12-11 同频 + Aura: the project's dark green filled whole cards (profile, route, next meet-up) and was read as the second brand
  // colour; Aura's second colour is a light cyan meant for small accents, so the cards came out bright cyan and the founder said
  // the result did not match what she saw. A swap never turns a dark fill light: a dark second colour follows the kit's text
  // colour (its darkest ink), and the light text on it follows the page background.
  // 12-11 scenario tests (dark-only web app, two-brand site, SwiftUI app, Figma with variables): the same kind of flip showed up
  // elsewhere: a dark-only app got the kit's light set and turned white; a light info tint became a dark blue fill; a dark header
  // card read as "card" became white. Rules, checked by qa/rules for every kit:
  // - an app that is dark (its background is dark) gets the kit's dark set;
  // - a fill keeps its lightness: a dark fill that would turn light follows the kit's darkest ink (text in a light app), a light
  //   fill that would turn dark follows the soft brand fill (if it was a tint of the brand) or the raised surface;
  // - the main colour may change lightness (a lime button can become a deep blue one); the text on it then follows on-brand.
  const lumOf = (h) => { const x = hex(h); return x ? lum(x) : 0.5; };
  const darkApp = !!cur.dark, M = darkApp ? 'dark' : 'light';
  const val = (r) => hex(C[r]?.[M]) || hex(C[r]?.light);
  const hueOf = (h) => { const x = hex(h); if (!x) return null; const [r, g, bb] = [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, bb), mn = Math.min(r, g, bb); if (mx - mn < 0.04) return null; const d = mx - mn; const h0 = mx === r ? ((g - bb) / d) % 6 : mx === g ? (bb - r) / d + 2 : (r - g) / d + 4; return (h0 * 60 + 360) % 360; };
  const nearBrand = (o) => { const h1 = hueOf(o), h2 = hueOf(btn); if (h1 == null || h2 == null) return false; const d = Math.abs(h1 - h2); return Math.min(d, 360 - d) <= 35; };
  const FILL = new Set(['brand-2', 'surface', 'surface-shade', 'surface-raised', 'brand-soft', 'border', 'success', 'warning', 'danger', 'info']);
  const flipped = new Set();
  const STATW = (t) => { const m = /(warning|caution|success|positive|paid|danger|error|destructive|overdue|info)/i.exec(String(t || '')); return m ? ({ caution: 'warning', positive: 'success', paid: 'success', error: 'danger', destructive: 'danger', overdue: 'danger' }[m[1].toLowerCase()] || m[1].toLowerCase()) : null; };
  const deco = [];
  const add = (old, role, what) => {
    let o = hex(old), r = role, w = what;
    if (!o) return;
    const lo = lumOf(o), ln = lumOf(val(r));
    const stw = (/^(success|warning|danger|info)$/.exec(role) || [])[1] || STATW(what);
    if (stw && (lo > 0.65 || (lo < 0.12 && lumOf(val(stw)) > 0.2)) && val(stw + '-soft')) { r = stw + '-soft'; w = 'light ' + stw + ' backgrounds such as notices, tags and borders'; }
    else if (FILL.has(role) && !/^(success|warning|danger|info)$/.test(role) && lo < 0.12 && ln > 0.18) { r = darkApp ? 'surface-raised' : 'text'; w = 'dark fills such as cards, banners, headers and selected chips stay dark'; flipped.add('dark'); }
    // 12-11 Compose test: an orange used for run distances (text) became the kit's bright yellow second colour, 1.5:1 on white.
    // A mid or dark second colour that would turn light is mostly text and icons: it follows brand-2-ink, which reads on the page.
    else if (role === 'brand-2' && lo < 0.35 && ln - lo > 0.3 && val('brand-2-ink')) { r = 'brand-2-ink'; w = 'second-colour text and icons; where it fills a shape, use ' + val('brand-2').toUpperCase() + ' with ' + (val('on-brand-2') || '#111111').toUpperCase() + ' on it'; }
    else if (/^(text|text-muted)$/.test(role) && ((lo < 0.12 && ln > 0.45) || (lo > 0.45 && ln < 0.12))) { r = 'on-brand'; w = 'text that sits on main-colour fills'; }
    else if (FILL.has(role) && lo > 0.65 && ln < 0.25) { r = nearBrand(o) ? 'brand-soft' : 'surface-raised'; w = 'light tinted fills such as notices, tags and highlights stay light'; }
    // 12-11 SwiftUI test: #C7C7CC chevrons on white cards were read like the light text on the dark header and listed as such.
    // From the colour list alone the two cannot be told apart (同频 and the two-brand site have the same grey on dark fills), so
    // the rule stays, and the contrast check line below makes the AI fix the few places where it lands on a light fill.
    else if (/^on-brand-2$|^text|^text-muted$/.test(role) && flipped.has('dark') && lo > 0.45 && !darkApp) { r = 'surface'; w = 'text and icons on those dark fills'; }
    const n = val(r); if (!n || seen.has(o)) return; seen.add(o); if (o === n) return; if (r === 'brand-2') deco.push(pairs.length); pairs.push(`${o.toUpperCase()} → ${n.toUpperCase()} (${r}${w ? ': ' + w : ''}).`);
  };
  add(btn, 'brand', 'primary buttons and everywhere else this colour is used');
  const found = [...(cur.found || [])].sort((a, b) => (a.role === 'on-brand-2') - (b.role === 'on-brand-2') || (b.uses || 0) - (a.uses || 0));
  // 12-11 Figma test: an amber notice read as "accent, looks like warning" became the kit's pale grey; a status stays a status
  const STAT = { warning: 'warning', caution: 'warning', success: 'success', positive: 'success', danger: 'danger', error: 'danger', destructive: 'danger', info: 'info' };
  for (const c of found) { const st = /^(brand-2|surface-raised|brand-soft|accent)$/.test(c.role) && STAT[String(c.looks_like || '').toLowerCase().trim()]; add(c.hex, st || c.role, c.looks_like && c.looks_like !== (st || c.role) ? c.looks_like : ''); }
  // 12-11 two-brand site: six cover colours were all read as the second colour and came out the same green. With three or more
  // old colours on brand-2, the most used keeps it and the rest are spread over the kit's other accents, so they stay apart.
  if (deco.length >= 3) { const b2 = val('brand-2'), br = val('brand'), sf = val('surface'), card = val('surface-shade') || sf;
    // 12-12 Gemini/ChatGPT rerun: with only five accents for eleven covers, two neighbouring thumbnails got the same orange and a
    // pale cover sat on a white card at 1.2:1. Offer up to twelve distinct accents (the kit's accents and their tints towards the
    // page), drop any that would vanish on a card (below 1.35:1), and give each cover its own one while there are enough.
    const cand = [br, b2 && br ? mix(br, b2, 0.5) : null, val('brand-hover'), val('brand-2-ink'), ...[0.3, 0.5, 0.65].flatMap((t) => [sf && b2 ? mix(b2, sf, t) : null, sf && br ? mix(br, sf, t) : null]), val('brand-soft')]
      .filter(Boolean).map((x) => x.toUpperCase());
    const P = [...new Set(cand)].filter((x) => x !== (b2 || '').toUpperCase() && (!card || contrast(x, card) >= 1.35) && (!sf || contrast(x, sf) >= 1.35));
    const used = new Map(P.map((x) => [x, 0]));
    deco.slice(1).forEach((i) => { const o = pairs[i].slice(0, 7), lo = lumOf(o); if (!P.length) return; const pick = [...P].sort((a, b) => used.get(a) - used.get(b) || Math.abs(lumOf(a) - lo) - Math.abs(lumOf(b) - lo))[0]; used.set(pick, used.get(pick) + 1); pairs[i] = `${o} → ${pick.toUpperCase()} (decorative: covers, avatars and category colours stay different from each other).`; }); }
  // text on the primary button and other brand fills: say it, because the old text colour on the button is often the page text
  // colour (同频: dark green text on a lime button, which on a magenta button would be unreadable)
  { const ob = val('on-brand'), br = val('brand'); if (ob && br && btn && hex(btn) !== br) pairs.push(`text and icons on primary buttons and other main-colour fills → ${ob.toUpperCase()} (on-brand), whatever colour that text has now.`); }
  // 12-11 scenario tests (dark web app, two-brand site): swapping by value alone made text unreadable where a fill changed but
  // the text on it did not (white on a light-red delete button, orange logo text on a green header), and it merged colours that
  // were apart on purpose (a card border and its hover border, a box and its outline, a picture and the panel behind it).
  const extra = [];
  { const roles = new Set(pairs.map((x) => (x.match(/\(([a-z0-9-]+)/) || [])[1]));
    if (roles.has('danger') && val('danger-hover')) extra.push(`hover: danger buttons on hover → ${val('danger-hover').toUpperCase()} (danger-hover).`);
    for (const [f, on, what] of [['danger', 'on-danger', 'delete and other danger buttons'], ['brand-2', 'on-brand-2', 'second-colour fills'], ['brand-soft', 'on-brand-soft', 'soft main-colour fills such as tags and selected rows'], ...['success', 'warning', 'danger', 'info'].map((x) => [x + '-soft', 'on-' + x + '-soft', 'light ' + x + ' backgrounds'])]) { const v = val(on); if (roles.has(f) && v) extra.push(`text and icons on ${what} (the ${val(f).toUpperCase()} fill only; other fills keep their own text colour) → ${v.toUpperCase()} (${on}).`); }
    // borders: the strongest of several old borders (usually the hover or focus border) follows border-strong
    const bs = val('border-strong'), bd = pairs.filter((x) => /\(border\)/.test(x));
    if (bs && bd.length > 1) { const bg = lumOf(val('surface')); let best = null, bl = -1; for (const x of bd) { const o = x.slice(0, 7), d = Math.abs(lumOf(o) - lumOf(cur.colours?.surface || (darkApp ? '#000000' : '#FFFFFF'))); if (d > bl) { bl = d; best = x; } }
      if (best && bd.length > 2) { const i = pairs.indexOf(best); pairs[i] = `${best.slice(0, 7)} → ${bs.toUpperCase()} (border-strong: the strongest border, such as hover and focus borders).`; } }
  }
  // 12-11 dark web app and SwiftUI: switches followed whichever colour the list gave their old colour, and an off track vanished
  { const br = val('brand'), bs = val('border-strong'); if (br && bs) { const knob = bestInk(br, ['#FFFFFF', val('on-brand') || '#111111']).toUpperCase(); extra.push(`switches: switches, checkboxes and radio buttons → on: ${br.toUpperCase()} (brand) with a ${knob} knob or tick; off: track and outline ${bs.toUpperCase()} (border-strong) with a #FFFFFF knob.`); } }
  pairs.push(...extra);
  // 12-12 Gemini 3.8 Flash, Haiku and ChatGPT (web) on the same lists: the swap was right everywhere, but the two closing
  // "check it yourself" steps were mostly skipped (an orange button left on a green banner at 1.2:1, steppers and fields that
  // vanished on white cards, two covers merged). So the checks are worked out here and written as plain edits with values.
  const cardC = val('surface-shade') || val('surface'), page = val('surface');
  const fx = [];
  { const br = val('brand'), sw = new Map(pairs.map((x) => [x.slice(0, 7), (x.match(/→ (#[0-9A-F]{6})/) || [])[1]]));
    // coloured or dark areas the swap produces (headers, banners, dark cards): what a primary button and brand text need there
    const areas = [...new Set(pairs.filter((x) => (/\((brand-2|surface-raised)[:)]/.test(x) || /dark fills/.test(x)) && !/decorative/.test(x)).map((x) => (x.match(/→ (#[0-9A-F]{6})/) || [])[1]).filter((n) => n && page && contrast(n, page) >= 3))];
    for (const a of areas) { if (!br) break; const cb = contrast(br, a); const lines = [], onA = bestInk(a, [val('on-brand-2'), '#FFFFFF', cardC]).toUpperCase();
      if (cb < 3) { const fill = bestInk(a, [cardC, page, '#FFFFFF']).toUpperCase(), ink = bestInk(fill, [val('text'), val('on-brand'), '#111111']).toUpperCase(); lines.push(`filled primary buttons there get a ${fill} fill with ${ink} text (the main colour ${br.toUpperCase()} would be ${cb}:1 against it, too close to see)`); }
      if (contrast(br, a) < 4.5) { const ink = bestInk(a, [val('on-brand-2'), '#FFFFFF', cardC]).toUpperCase(); lines.push(`links, prices and other main-colour text there use ${ink}`); }
      if (lines.length) fx.push(`fix: on ${a.toUpperCase()} areas (headers, banners and cards filled with it): ${lines.join('; ')}. Outline and ghost buttons there keep no fill, with ${onA} text and outline (check that the rule for the filled button does not also catch them, for example .banner .btn also matching .btn.btn-outline). Elsewhere the main colour stays as listed.`); }
    // control outlines: the plain border colour is usually about 1.3:1 on a card, so a stepper or an outlined field disappears
    const bd = val('border'), bs = val('border-strong');
    if (bd && bs && cardC && contrast(bd, cardC) < 3) fx.push(`fix: outlines of steppers (− / + boxes), outline and secondary buttons, segmented controls, and text fields, selects and search boxes → 1px ${bs.toUpperCase()} (border-strong). The plain border ${bd.toUpperCase()} is only ${contrast(bd, cardC)}:1 on ${cardC.toUpperCase()}, so these controls cannot be seen. A field or search box with no outline now, whose fill is the same as what is behind it, gets this outline too. Card edges and dividers keep ${bd.toUpperCase()}.`);
    // two old colours that end up the same and are used for different things: say which one moves
    const byNew = new Map(); for (const x of pairs) { const m = x.match(/^(#[0-9A-F]{6}) → (#[0-9A-F]{6}) \(([a-z0-9-]+)/); if (m && /^(brand-hover|danger|border)$/.test(m[3])) { (byNew.get(m[2] + m[3]) || byNew.set(m[2] + m[3], []).get(m[2] + m[3])).push(m[1]); } }
    for (const [k, olds] of byNew) if (olds.length > 1) { const role = k.slice(7), alt = { 'brand-hover': val('brand-pressed'), danger: val('danger-hover'), border: bs }[role]; if (alt) fx.push(`fix: ${olds.join(' and ')} all become ${k.slice(0, 7)}. Where two of them sit together (a button and its hover, a box and its outline), the second one (hover or outline) uses ${alt.toUpperCase()} instead.`); } }
  pairs.push(...fx);
  if (pairs.length) pairs.push(`check: anything the lines above did not cover: text needs 4.5:1 and icons and filled buttons 3:1 against what is right behind them. If one falls short, use whichever of ${[...new Set(['text', 'text-muted', 'surface', 'on-brand'].map(val).filter(Boolean))].map((v) => v.toUpperCase()).join(' / ')} reads best there, and tell me where.`);
  // without the project's own colour list, only the roles it surely has (derived ones such as on-brand are not in the project)
  if (!found.length) for (const r of ['text', 'surface', 'brand-2', 'border']) add(cc[r], r, '');
  let lastStep = null;
  // 12-12: hard-coded colours were missed (ChatGPT changed only the stylesheet and said the pages needed no change). A plain search
  // and replace in a fixed order, then a search that must find nothing, is something every model follows.
  { const sw = pairs.map((x) => x.match(/^(#[0-9A-F]{6}) → (#[0-9A-F]{6})/)).filter(Boolean).map((m) => [m[1], m[2]]);
    if (sw.length) {
      const order = [], rest = [...sw];
      while (rest.length) { const k = rest.findIndex(([o, n]) => !rest.some(([o2]) => o2 !== o && o2 === n)); order.push(...rest.splice(k >= 0 ? k : 0, 1)); }
      const keep = new Set(Object.values(C).flatMap((v) => [hex(v?.light), hex(v?.dark)]).filter(Boolean).map((x) => x.toUpperCase()));
      for (const x of pairs) for (const m of x.matchAll(/→[^#]*(#[0-9A-F]{6})/g)) keep.add(m[1]);
      const look = sw.map(([o]) => o).filter((o) => !keep.has(o));
      const rgbPat = (h) => rgbOf(h).join(',\\s*');
      const re = look.map((o) => o.slice(1).toLowerCase()).concat(look.map(rgbPat)).join('|');
      // the colour lines are printed in this order, so a plain find-and-replace from top to bottom never rewrites a new value
      const pos = new Map(order.map(([o], i) => [o, i])); const cl = pairs.filter((x) => pos.has(x.slice(0, 7))).sort((x, y) => pos.get(x.slice(0, 7)) - pos.get(y.slice(0, 7))); let ci = 0; for (let i = 0; i < pairs.length; i++) if (pos.has(pairs[i].slice(0, 7))) pairs[i] = cl[ci++];
      if (look.length) lastStep = `Last step: run this search from the project root. It must print nothing; each line it prints is a colour that was missed. Fix it, or tell me why it stays.\n  rg -n -i --glob '!DESIGN*.md' -e '${re}' .\n  (without rg: grep -rniE '${re}' --exclude='DESIGN*.md' .)${look.length < sw.length ? `\n  Old values that the new style uses too are left out of the search: ${sw.map(([o]) => o).filter((o) => keep.has(o)).join(', ')}.` : ''}`;
    } }
  if (pairs.length) out.push(`Colours: first do the "Colour old → new" lines below as a plain find-and-replace, from top to bottom (that order never rewrites a value you just wrote), in every file except DESIGN*.md: theme files, stylesheets and every screen, including colours typed in directly, so every element that uses a colour changes, not only the element named. Catch each old value in upper and lower case, as the 3-digit short form, with an alpha ending (#8B5CF633 keeps its last two digits), as rgb(r, g, b) or rgba(r, g, b, a) (keep a), and as 0xFFRRGGBB (Kotlin) or 0xRRGGBB (Swift). The lines after the colour lines then change particular elements on top of that. If a screen uses a colour that is not in this list, do not skip it silently: tell me which colour, where, and which new colour you would use.`, ...pairs.map((x) => (/^text and icons/.test(x) ? 'T' + x.slice(1) : /^check: /.test(x) ? 'Then ' + x.slice(7) : /^switches: /.test(x) ? 'S' + x.slice(11) : /^hover: /.test(x) ? 'D' + x.slice(8) : /^fix: /.test(x) ? 'Then, ' + x.slice(5) : 'Colour ' + x)));

  const card = num(cur.corners?.card), b = cur.corners?.button;
  if (card != null && card !== s.radius.levels[s.radius.map.card || 'large']) out.push(`Card corners → ${s.radius.levels[s.radius.map.card || 'large']}px on every card, panel and cover image (read as ${card}px now).`);
  if (b != null) { const now = num(b) >= 100 || b === 'full' ? 'full' : `${num(b)}px`, next = s.radius.map.button === 'full' ? 'full' : `${s.radius.levels[s.radius.map.button || 'medium']}px`; if (now !== next) out.push(`Button corners → ${next} on every button with a text label (read as ${now} now); round icon-only buttons, chips, tags and avatars keep their shape.`); }
  { const moved = [...new Set((cur.spacing_common || []).map(Number))].filter((v) => v > 0 && !s.spacing.scale.includes(v)).sort((x, y) => x - y).map((v) => `${v} → ${s.spacing.scale.reduce((p, x) => (Math.abs(x - v) < Math.abs(p - v) || (Math.abs(x - v) === Math.abs(p - v) && x < p) ? x : p))}`); if (moved.length) out.push(`Spacing (px): ${moved.join(', ')}.`); }
  if (cur._ch) out.push(`Buttons and fields → ${s.controlHeight}px tall: main buttons with a text label and input fields (read as ${cur._ch}px now); icon-only buttons and small inline buttons (under 36px tall now, such as Edit or Follow next to a title) keep their size.`);
  if (cur.shadow === 'none' && s.shadow.sm !== 'none') out.push('Cards get a small shadow (the project uses borders only now).');
  if (cur.shadow && cur.shadow !== 'none' && s.shadow.sm === 'none') out.push('Shadows are removed (flat).');
  const fh = cur.font_heading, fb = cur.font_body;
  if (fh && firstFam(fh) !== firstFam(s.type.heading)) out.push(`Heading font → ${firstFam(s.type.heading)} on every heading and title (read as ${firstFam(fh)} now)${fontNote(s.type.heading)}.`);
  if (fb && firstFam(fb) !== firstFam(s.type.body)) out.push(`Text font (read as ${firstFam(fb)} now) → ${/apple-system|SF Pro/.test(firstFam(s.type.body)) ? 'SF Pro, the iPhone system font (PingFang SC for Chinese; in Figma or on the web, where those are missing, use Inter and Noto Sans SC)' : /Roboto/.test(firstFam(s.type.body)) ? 'Roboto, the Android system font (Noto Sans SC for Chinese)' : firstFam(s.type.body)}.`);
  if (lastStep) out.push(lastStep);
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
  ios: { name: 'iPhone (iOS)', unit: 'pt', min: 44, toolkit: 'SwiftUI', theme: 'design/Theme.swift', sysHeads: /^(sf pro rounded|new york|ui-rounded|ui-serif)/i, font: '-apple-system, "SF Pro Text", "PingFang SC", "Hiragino Sans", sans-serif', fontName: 'SF Pro (system font)',
    habits: ['Navigation: a large title on top-level screens, a tab bar at the bottom (2 to 5 tabs), push to go deeper, swipe back.', 'Sheets for tasks, alerts only to confirm; the main action sits at the bottom within thumb reach.', 'Touch targets are at least 44 pt, even when the icon is smaller.', 'Grouped lists for settings; separators use the border colour.', 'Text sizes are the defaults; let Dynamic Type scale them.'] },
  android: { name: 'Android', unit: 'dp', min: 48, toolkit: 'Jetpack Compose', theme: 'design/Theme.kt', sysHeads: /^(noto serif|serif)$/i, font: 'Roboto, "Noto Sans CJK SC", "Noto Sans", sans-serif', fontName: 'Roboto (system font)',
    habits: ['Navigation: a top app bar, a navigation bar at the bottom (3 to 5 destinations), the system back gesture.', 'Dialogs for decisions, bottom sheets for options.', 'Touch targets are at least 48 dp.', 'Text sizes are sp and follow the user setting; spacing, corners and sizes are dp.'] },
};
const GENERIC = /^(inter|system-ui|-apple-system|sf pro(?! rounded)|roboto|helvetica|arial|sans-serif|segoe ui|pingfang|noto sans)/i;
export function forPlatform(s, p = 'web', over = {}) {
  const P = PLATFORMS[p] || PLATFORMS.web, o = JSON.parse(JSON.stringify(s));
  o.platform = PLATFORMS[p] ? p : 'web';
  if (o.size) o.size = { ...CTRL_SIZE[o.platform] };
  if (o.platform === 'web') { if (over.ch) o.controlHeight = over.ch; return o; }
  o.controlHeight = over.ch || Math.max(P.min, s.controlHeight || 0);
  const head = firstFam(s.type.heading), body = firstFam(s.type.body);
  o.fonts = { heading: 'system', body: 'system' };
  if (over.body === 'brand' && !GENERIC.test(body)) o.fonts.body = 'brand'; else o.type.body = P.font;
  if (GENERIC.test(head) || over.heading === 'system') o.type.heading = P.font;
  else if (P.sysHeads && P.sysHeads.test(head)) o.fonts.heading = 'system-face';
  else o.fonts.heading = 'brand';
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
    `This file is for the ${P.name} app. Colours and icons are the same on every platform. Corners, text sizes and controls keep the same style but use ${P.name === 'Android' ? 'Android' : 'iOS'} sizes; the values in this file are already the ${P.name === 'Android' ? 'Android' : 'iOS'} ones.`, '',
    `- Units: every size in this file is written in px; on ${P.name} read 1 px as 1 ${P.unit}${s.platform === 'android' ? ' (text sizes as sp)' : ''}.`,
    `- Fonts: ${P.fontName}${brandFonts.length ? `, except ${[...new Set(brandFonts)].join(' and ')} (bundle the font file with the app)` : ''}.`,
    ...(s.fonts?.heading === 'system-face' ? [`- Headings: ${firstFam(s.type.heading)}, built into the system (${s.platform === 'ios' ? (/rounded/i.test(s.type.heading) ? 'Font.system(design: .rounded)' : 'Font.system(design: .serif)') : 'FontFamily.Serif'}); no font file to bundle.`] : []),
    `- Buttons and fields are ${s.controlHeight} ${P.unit} high.`,
    ...P.habits.map((h) => `- ${h}`), ''];
  if (s.controls) L.push(s.platform === 'ios'
    ? `- Controls: use the system ones, styled by the theme: Toggle with .tint(Theme.Colors.brand), Picker(.segmented) for 2 to 4 choices, Menu for pick lists, .sheet for tasks, .alert or .confirmationDialog to confirm, a checkmark in a list row instead of a checkbox. Buttons follow Controls below (primary filled, secondary ${s.controls.btn2 === 'soft' ? 'brand-soft fill' : 'outlined'}); destructive buttons use role: .destructive.`
    : `- Controls: Material 3 components with the theme's colour scheme (primary = brand, onPrimary = on-brand, primaryContainer = brand-soft, secondary = brand-2, surface = surface, surfaceContainer = surface-shade, surfaceContainerHigh = surface-raised, outline = border-strong, outlineVariant = border, error = danger). Button, ${s.controls.btn2 === 'soft' ? 'FilledTonalButton' : 'OutlinedButton'} for secondary, TextButton for ghost, ${s.controls.field === 'outline' ? 'OutlinedTextField' : 'TextField'} for fields, Switch, Checkbox, RadioButton, ${s.controls.tabs === 'line' ? 'TabRow' : 'SegmentedButton'} for tabs, DropdownMenu, AlertDialog, ModalBottomSheet, Snackbar.`, '');
  if (s.platform === 'ios') L.push('## Using it in SwiftUI', '', 'The values are in design/Theme.swift. In screens use `Theme.Colors.brand`, `Theme.Space.s3`, `Theme.Radius.medium`, `Theme.Text.body` and `.frame(minHeight: Theme.controlHeight)`; never write `Color(red:…)`, `.system(size:)` or a raw number for spacing or corners.', '');
  else L.push('## Using it in Jetpack Compose', '', 'The values are in design/Theme.kt. Build the MaterialTheme colour scheme from `LightColors` / `DarkColors`, and in screens use `Space.s3`, `Radius.medium`, `TextSize.body` and `Modifier.heightIn(min = ControlHeight)`; never write `Color(0xFF…)` or a raw dp value in a screen.', '');
  return L;
}
// The controls as DESIGN.md components (front matter) and as plain rules (## Controls). Colours are roles, sizes are tokens.
function controlComponents(s, has, ref) {
  const C = [], c = s.controls, R = (e, d) => q(`{rounded.${lvl(s, s.radius.map[e], d)}}`), ch = s.controlHeight ? { height: `${s.controlHeight}px` } : {}, sz = s.size;
  if (has('brand-hover')) C.push(['button-primary-hover', { backgroundColor: ref('brand-hover'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}) }]);
  if (has('brand-pressed')) C.push(['button-primary-pressed', { backgroundColor: ref('brand-pressed'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}) }]);
  if (c.btn2 === 'soft' && has('brand-soft')) C.push(['button-secondary', { backgroundColor: ref('brand-soft'), textColor: ref('on-brand-soft'), rounded: R('button', 'medium'), ...ch }]);
  else if (has('surface')) C.push(['button-secondary', { backgroundColor: ref('surface'), textColor: ref('text'), rounded: R('button', 'medium'), ...ch }]);
  if (has('surface')) C.push(['button-ghost', { backgroundColor: ref('surface'), textColor: ref(has('brand-ink') ? 'brand-ink' : 'text'), rounded: R('button', 'medium'), ...ch }]);
  if (has('danger')) C.push(['button-danger', { backgroundColor: ref('danger'), ...(has('on-danger') ? { textColor: ref('on-danger') } : {}), rounded: R('button', 'medium'), ...ch }]);
  const fieldBg = c.field === 'filled' && has('surface-shade') ? 'surface-shade' : 'surface';
  if (has(fieldBg)) C.push(['input', { backgroundColor: ref(fieldBg), ...(has('text') ? { textColor: ref('text') } : {}), rounded: c.field === 'line' ? q('0px') : R('input', 'medium'), typography: q('{typography.body}'), ...ch, padding: `${s.spacing.scale[2]}px` }]);
  if (has('danger')) C.push(['input-error', { backgroundColor: ref(fieldBg), textColor: ref('danger') }]);
  if (has('surface')) C.push(['checkbox', { backgroundColor: ref('surface'), rounded: R('checkbox', 'small'), size: `${sz.check}px` }]);
  if (has('brand')) C.push(['checkbox-checked', { backgroundColor: ref('brand'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}), rounded: R('checkbox', 'small'), size: `${sz.check}px` }]);
  if (has('brand')) C.push(['radio-checked', { backgroundColor: ref('brand'), rounded: q('{rounded.full}'), size: `${sz.check}px` }]);
  if (has('border-strong')) C.push(['switch', { backgroundColor: ref('border-strong'), rounded: q('{rounded.full}'), width: `${sz.swW}px`, height: `${sz.swH}px` }]);
  if (has('brand')) C.push(['switch-on', { backgroundColor: ref('brand'), rounded: q('{rounded.full}'), width: `${sz.swW}px`, height: `${sz.swH}px` }]);
  const tab = c.tabs === 'line' ? { backgroundColor: ref('surface'), textColor: ref(has('brand-ink') ? 'brand-ink' : 'brand') } : c.tabs === 'pill' ? { backgroundColor: ref('brand-soft'), textColor: ref('on-brand-soft'), rounded: q('{rounded.full}') } : { backgroundColor: ref('surface'), textColor: ref('text'), rounded: R('button', 'medium') };
  if (has('surface') && (c.tabs !== 'pill' || has('brand-soft'))) C.push(['tab-active', tab]);
  if (has('surface')) C.push(['menu', { backgroundColor: ref('surface'), ...(has('text') ? { textColor: ref('text') } : {}), rounded: R('menu', 'medium'), padding: `${s.spacing.scale[0]}px` }]);
  if (has('surface-raised')) C.push(['menu-item-hover', { backgroundColor: ref('surface-raised'), ...(has('text') ? { textColor: ref('text') } : {}), rounded: q('{rounded.small}') }]);
  if (has('surface')) C.push(['dialog', { backgroundColor: ref('surface'), ...(has('text') ? { textColor: ref('text') } : {}), rounded: R('dialog', 'large'), padding: `${s.spacing.scale[4]}px` }]);
  if (has('text') && has('surface')) C.push(['toast', { backgroundColor: ref('text'), textColor: ref('surface'), rounded: R('toast', 'medium'), typography: q('{typography.body}'), padding: `${s.spacing.scale[2]}px` }]);
  if (has('text') && has('surface')) C.push(['tooltip', { backgroundColor: ref('text'), textColor: ref('surface'), rounded: R('tooltip', 'small'), typography: q('{typography.small}'), padding: `${s.spacing.scale[0]}px` }]);
  if (has('brand')) C.push(['badge', { backgroundColor: ref('brand'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}), rounded: R('badge', 'full'), typography: q('{typography.small}') }]);
  if (has('brand-soft')) C.push(['avatar', { backgroundColor: ref('brand-soft'), textColor: ref('on-brand-soft'), rounded: q('{rounded.full}'), size: `${sz.avatar}px` }]);
  if (has('surface-raised')) C.push(['list-row-selected', { backgroundColor: ref('surface-raised'), ...(has('text') ? { textColor: ref('text') } : {}) }]);
  return C;
}
// 12-12: the bold token sets (Ledger, Lift, Journal, Cloud, Pop) have a signature beyond corners and type: how cards sit,
// one hero element per screen, labels, icon boxes, checks, numbers, buttons, fields and tabs. Written as rules the AI can follow.
export const SIGNATURE = {
  surf: { line: 'Cards: surface fill with a 1px border line and no shadow. Separate groups with thin rules.', shadow: 'Cards: surface (white) fill, no border, the medium shadow, floating on the tinted page background described below.', none: 'No cards: content sits on the page, separated by 1px border rules above each group and by white space. No card fills, borders or shadows.', tint: 'Cards: no border, no shadow; fill = surface mixed with 8% brand (a soft tint).', block: 'Cards: surface fill, 2px text-colour border and the solid drop shadow (offset straight down, no blur). Bold and flat.' },
  hero: { ink: 'Hero: the one key number or summary card on each screen is a dark block: text-colour fill, surface-colour text.', gradient: 'Hero: the one key card on each screen has a brand gradient fill (brand to a brand/brand-2 mix, 135°) with on-brand text.', type: 'Hero: no special card; the key number or headline is set very large in the heading font (about 1.35× the largest size).', glow: 'Hero: the key card has a soft brand glow (radial, about 26% brand fading to surface from the top-left corner).', accent: 'Hero: the key card is filled with brand-2 mixed into the surface (about 24%), like a coloured sticker.' },
  label: { plain: '', caps: 'Small labels (stat labels, field labels, section kickers): uppercase, smallest size, weight 600, letter-spacing 0.06em.', spaced: 'Small labels: uppercase, smallest size, letter-spacing 0.14em, regular weight.' },
  icbox: { none: 'Icons in lists and cards sit bare (no background box), in text-muted.', square: 'Icons in lists and cards sit in a small-cornered square box with a light brand tint.', circle: 'Icons in lists and cards sit in a circle with a light brand tint.', tile: 'Icons in lists and cards sit in a solid brand tile (medium corners) in on-brand colour.' },
  check: { square: '', round: 'Checkboxes are round (fully rounded), like the radio buttons.' },
  num: { tnum: 'Numbers use tabular (equal-width) figures.', onum: 'Numbers use old-style figures.' },
  btn: { solid: '', chunky: 'Primary and secondary buttons have a 2px text-colour border and a solid 3px drop shadow straight down (no blur).' },
  field: { outline: '', white: 'Fields are white with no border and a tiny shadow, sitting on the tinted ground.', underline: '', tint: '', thick: 'Fields have a 2px text-colour border.' },
  tabs: { line: '', pill: '', underline: 'Tabs: plain labels; the active one is underlined with a 2px text-colour line.', seg: '', chunky: 'Tabs: the active tab is a brand block with a 2px text-colour border.' },
};
function signatureProse(s) {
  const g = s.signature, out = [];
  for (const k of ['surf', 'hero', 'label', 'icbox', 'check', 'num', 'btn', 'field', 'tabs']) { const t = SIGNATURE[k]?.[g[k]]; if (t) out.push('- ' + t); }
  if (g.bgShade || g.bgMix) out.push(`- The page background (behind cards) is surface with ${[g.bgShade ? `${g.bgShade}% text colour` : '', g.bgMix ? `${g.bgMix}% brand` : ''].filter(Boolean).join(' and ')} mixed in. This is the only page background.`);
  if (g.divider) out.push('- Use thin 1px border rules between list rows and sections.');
  if (g.track) out.push(`- Headings: letter-spacing ${g.track}em.`);
  if (g.dark && s.dark) {
    const d = g.dark, dl = [];
    dl.push('Inverse blocks (a dark hero block, toasts, tooltips, floating tab bars, dark side bars) become surface-raised with text-colour text, never a light block.');
    dl.push('White fills (fields, dialogs, the selected segment) become surface-raised; the segment track becomes surface.');
    dl.push('Cards use surface-shade.');
    if (d.bgMix != null || d.bgShade != null) dl.push(`The page background mixes in ${d.bgShade ?? g.bgShade ?? 0}% text colour and ${d.bgMix ?? g.bgMix ?? 0}% brand.`);
    if (d.tintMix) dl.push(`Tinted cards use ${d.tintMix}% brand instead.`);
    if (d.outline) dl.push(`Thick outlines use the text colour at ${d.outline}% opacity.`);
    if (d.shadow) dl.push(d.shadow === 'none' ? 'No shadows.' : `Shadow: ${d.shadow}.`);
    dl.push('Text on danger and second-colour fills is chosen by contrast (see on-danger and on-brand-2).');
    out.push('- **In dark mode**: ' + dl.join(' '));
  }
  return out.length ? ['## Signature', '', 'What makes this style recognisable. Apply these everywhere they fit, on every screen.', '', ...out, ''] : [];
}
function controlProse(s) {
  const c = s.controls, h = s.controlHeight ? `${s.controlHeight}px` : 'the control height', sp = s.spacing.scale, sz = s.size, st = s.state, mo = s.motion;
  const r = (e, d) => { const v = lvl(s, s.radius.map[e], d); return v === 'full' ? 'fully round' : `${v} corners (${s.radius.levels[v]}px)`; };
  const ink = s.colours['brand-ink'] ? 'brand-ink' : 'brand';
  return ['## Controls', '', 'Every control below has all of its states. A state changes colour or opacity only; size and position never move (no layout shift).', '',
    `- **States, for every control**: hover = brand-hover on brand fills, otherwise a text-coloured overlay at ${Math.round(st.hover * 100)}%; pressed = brand-pressed, otherwise ${Math.round(st.pressed * 100)}%; focus (keyboard) = focus ring ${s.focus.width}px ${s.focus.color}, ${s.focus.offset}px outside, never removed; disabled = opacity ${st.disabled}, no hover, not clickable; loading = a spinner in place of the icon, the label stays and the width does not change.`,
    `- **Buttons**: ${h} high, text body size weight ${c.weight}, padding ${sp[2]}–${sp[3]}px left and right, ${r('button', 'medium')}, icon ${s.icons.size}px with ${sp[0]}px gap. Primary: brand fill, on-brand text (one per screen). Secondary: ${c.btn2 === 'soft' ? (s.signature?.btn === 'chunky' ? 'brand-soft fill, on-brand-soft text, 2px text-colour border and a solid 3px drop shadow straight down (see Signature)' : 'brand-soft fill, on-brand-soft text, no border') : s.signature?.btn === 'chunky' ? 'surface fill, text colour, 2px text-colour border and a solid 3px drop shadow straight down (see Signature)' : 'surface fill, text colour, 1px border-strong border'}. Ghost: no fill, ${ink} text, fill appears only on hover. Danger: danger fill, on-danger text, only for deleting or other actions that cannot be undone.`,
    `- **Text fields, text areas and selects**: ${s.signature?.field === 'white' ? `white fill (surface-raised in dark mode), no border, the tiny shadow 0 1px 2px rgba(16,24,40,.08), ${h} high, ${r('input', 'medium')}` : s.signature?.field === 'thick' ? `surface fill (surface-raised in dark mode) with a 2px text-colour border, ${h} high, ${r('input', 'medium')}` : c.field === 'line' ? `no box: a 1px border-strong line under the text, ${h} high` : c.field === 'filled' ? `surface-shade fill, no border until focus, ${h} high, ${r('input', 'medium')}` : `surface fill with a 1px border line, border-strong on hover, ${h} high, ${r('input', 'medium')}`}; padding ${sp[2]}px. Label above in small size, text colour; placeholder text-muted; helper text below in small size, text-muted. Focus: ${c.field === 'line' ? 'the line turns brand and 2px' : 'border turns brand (2px for filled) plus the focus ring'}. Error: border or line danger, the helper text becomes the error message in danger, with an icon. A text area is the same field, at least 3 lines high. A select is the same field with a chevron-down icon on the right and opens a menu.`,
    `- **Checkbox and radio**: ${sz.check}px box, ${r('checkbox', 'small')} (radio fully round), 1.5px border-strong outline. Checked: brand fill with an on-brand check (radio: brand ring with a brand dot). The label sits ${sp[1]}px to the right, and the whole row is clickable, at least ${s.controlHeight || 40}px high.`,
    `- **Switch**: ${sz.swW}×${sz.swH}px, fully round. Off: border-strong track. On: brand track. The thumb is white (#FFFFFF) in light and dark, with the small shadow. It moves in ${mo.fast}ms.`,
    `- **Tabs and segmented choices**: ${c.tabs === 'line' ? `text-muted labels; the active tab is ${ink} with a 2px brand line under it` : c.tabs === 'pill' ? `text-muted labels; the active tab is a fully round brand-soft pill with on-brand-soft text` : `a surface-raised track with ${sp[0]}px inside; the active choice is a surface block with the small shadow and text colour`}. 2 to 5 tabs; labels never wrap.`,
    `- **Menus and dropdowns**: surface fill, 1px border, the medium shadow, ${r('menu', 'medium')}, ${sp[0]}px inside. Items ${s.controlHeight ? s.controlHeight - 4 : 36}px high, ${sp[2]}px padding; hover surface-raised; the selected item has a check; danger items in danger.`,
    `- **Dialogs and sheets**: surface fill, the medium shadow, ${r('dialog', 'large')}, ${sp[4]}px padding, at most 480px wide on the web; overlay behind. Title in heading size, actions at the bottom right (primary last). A bottom sheet has the same fill with only its top corners rounded.`,
    `- **Toast**: text-colour fill with surface-coloured text, ${r('toast', 'medium')}, the medium shadow, bottom centre (top on the web is fine), gone after 4 seconds; one action at most, in brand-soft or brand-ink.`,
    `- **Tooltip**: text-colour fill, surface-coloured text, small size, ${r('tooltip', 'small')}, ${sp[0]}px padding, after a short hover delay; never holds a button.`,
    `- **Badge, tag and avatar**: badges are brand with on-brand text in small size, fully round; status uses success, warning, danger or info as text on a light fill of the same colour; a neutral status (draft, cancelled, archived) is text-muted on surface-raised. Avatars are ${sz.avatar}px, fully round, brand-soft with on-brand-soft initials when there is no picture.`,
    `- **List rows**: at least ${(s.controlHeight || 40) + 8}px high, ${sp[2]}–${sp[3]}px padding, a 1px border line between rows, hover surface-raised, the selected row surface-raised with ${ink} text.`,
    `- **Motion**: ${mo.fast}ms for small changes (hover, switch, checkbox), ${mo.base}ms for menus, dialogs and sheets, easing cubic-bezier(${mo.ease.join(', ')}). Follow reduced-motion: fade only.`, ''];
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
  if (has('brand')) C.push(['button-primary', { backgroundColor: ref('brand'), ...(has('on-brand') ? { textColor: ref('on-brand') } : {}), rounded: q(`{rounded.${lvl(s, s.radius.map.button, 'medium')}}`), typography: q('{typography.body}'), ...(s.controlHeight ? { height: `${s.controlHeight}px` } : {}), padding: `${s.spacing.scale[2]}px` }]);
  if (has('surface-shade') || has('surface')) C.push(['card', { backgroundColor: ref(has('surface-shade') ? 'surface-shade' : 'surface'), ...(has('text') ? { textColor: ref('text') } : {}), rounded: q(`{rounded.${s.radius.map.card || 'large'}}`), padding: `${s.spacing.scale[3]}px` }]);
  if (has('text') && has('surface')) C.push(['page', { backgroundColor: ref('surface'), textColor: ref('text'), typography: q('{typography.body}') }]);
  if (has('text-muted') && has('surface')) C.push(['caption', { backgroundColor: ref('surface'), textColor: ref('text-muted'), typography: q('{typography.small}') }]);
  if (has('brand-ink') && has('surface')) C.push(['link', { backgroundColor: ref('surface'), textColor: ref('brand-ink') }]);
  if (has('surface-raised') && has('text')) C.push(['sidebar', { backgroundColor: ref('surface-raised'), textColor: ref('text') }]);
  if (has('border')) C.push(['divider', { backgroundColor: ref('border'), height: '1px' }]);
  if (has('brand-2')) C.push(['tag', { backgroundColor: ref('brand-2'), ...(has('on-brand-2') ? { textColor: ref('on-brand-2') } : {}), rounded: q(`{rounded.${lvl(s, s.radius.map.tag, 'full')}}`), typography: q('{typography.small}') }]);
  for (const st of ['success', 'warning', 'danger', 'info']) if (has(st) && has('surface')) C.push([`status-${st}`, { backgroundColor: ref('surface'), textColor: ref(st), typography: q('{typography.small}') }]);
  if (s.controls) C.push(...controlComponents(s, has, ref));
  if (C.length) { Y.push('components:'); for (const [n, props] of C) { Y.push(`  ${n}:`); for (const [k, v] of Object.entries(props)) Y.push(`    ${k}: ${v}`); } }
  Y.push('---', '');
  const L = [...Y, `<!-- ${MARK}: written by Picker by LINE & STONE. Edit it freely.${tokens ? ` The same values are in ${tokens} (DTCG), next to this file.` : ''} -->`, ''];
  L.push('## Overview', '', `${s.kit ? `Style: LINE & STONE ${s.kit.title}${s.kit.full ? '' : ' (base colours)'}. ` : ''}Every new screen and every change follows this file. When something is not covered, use the nearest rule here; never invent a new colour, size, corner or icon set.`, '');
  { const ch = (s.changes || []).filter((x) => !PROCESS.test(x)); if (ch.length) L.push('Changes from the app as it is now (everything else stays):', '', ...ch.map((x) => `- ${x}`), ''); }
  L.push(...platformSection(s));
  L.push('## Colors', '');
  if (names.length) {
    L.push('Use the role, never a raw colour value in a screen.' + (s.dark ? ' Dark values are under colors.dark; every screen works in light and dark.' : ''), '');
    for (const n of names) { const c = s.colours[n]; const use = n === 'brand-soft' && (s.controls?.btn2 || 'outline') !== 'soft' ? String(c.use || '').replace(/secondary buttons, /, '') : c.use; L.push(`- **${n}** (${c.light || '-'}${s.dark && c.dark ? ` / dark ${c.dark}` : ''}): ${use || ''}`); }
    L.push('', 'One primary action per screen uses brand. Status colours only for status. Text on a brand or brand-2 fill uses on-brand or on-brand-2.', '');
    if (s.contrast?.length) L.push(`Low contrast (below 4.5:1, large text only): ${s.contrast.map((c) => `${c.text} on ${c.on}${c.mode === 'dark' ? ' in dark' : ''} ${c.ratio}:1`).join(', ')}.`, '');
  } else L.push(s.colourNote || 'Keep the colours the project uses now. Do not add new ones; name a role here before using a new colour.', '');
  L.push('## Typography', '', `Sizes: ${Object.entries(tr).map(([k, v]) => `${k} ${v}`).join(', ')} (px). No other sizes.`, `Headings: ${s.type.heading}, weight ${s.type.heading_weight}. Text: ${s.type.body}.`, ...(s.type.latinHeading ? [`${firstFam(s.type.heading)} has no Chinese, Japanese or Korean characters: those use the fallback fonts after it, so the heading font mainly changes Latin letters and numbers.`] : []), '');
  L.push('## Layout', '', `${s.spacing.grid}px grid. Spacing: ${s.spacing.scale.join(', ')} (px). No other values for padding, gaps or margins. A value that is not in the list: use the nearest one; exactly halfway, use the smaller.`, '');
  L.push('## Elevation & Depth', '', `Shadows: small ${s.shadow.sm}${s.signature ? '' : ' (cards)'}, medium ${s.shadow.md} (menus, dialogs${s.signature?.surf === 'shadow' ? ', and cards' : ''}).${s.signature ? ' Cards follow the Signature section (fill, border and shadow).' : ''} Focus ring ${s.focus.width}px ${s.focus.color}, offset ${s.focus.offset}px. Overlay behind dialogs: ${s.overlay.light}${s.dark ? ` (dark ${s.overlay.dark})` : ''}.`, '');
  L.push('## Shapes', '', `Corner style: ${s.radius.style}. Levels: small ${s.radius.levels.small}, medium ${s.radius.levels.medium}, large ${s.radius.levels.large}, full (round).`, '', Object.entries(s.radius.map).map(([k, v]) => `${k} ${v}${k === 'input' && s.controls?.field === 'line' ? ' (fields here are underlined, so they show no corners; see Controls)' : ''}`).join(', ') + '.', '');
  const lib = s.icons.library === 'lineandstone-free' ? 'the free LINE & STONE icons in icons-free.svg (use <use href="#ls-name"> or copy the paths; for an icon that is not in the file, draw an outline icon of the same size and stroke, never mix in another icon set)' : s.icons.library === 'lineandstone' ? 'LINE & STONE icons (if the project does not have the icon files yet, keep its current icons)' : s.icons.library === 'current' ? 'the icon set this project already uses' : `${s.icons.library} icons`;
  L.push('## Components', '', 'The components in the front matter are the reference: copy their values for anything similar.', '', `Icons: only ${lib}, ${s.icons.size}px, ${s.icons.stroke}px stroke, colour follows the text next to it. One icon set in the whole app. Icon-only buttons get an accessible label.`, '');
  if (s.signature) L.push(...signatureProse(s));
  if (s.controls) L.push(...controlProse(s));
  L.push("## Do's and Don'ts", '', '- Do use the colour roles, the spacing list, the corner levels and the type sizes above.', ...(s.controls ? ['- Do give every control all of its states (hover, pressed, focus, disabled, and error for fields) exactly as in Controls above.', '- Don\'t restyle a control per screen: a second button or field look is a new rule in this file first.'] : []), '- Don\'t write raw colour values in screens.', '- Don\'t use spacing, corner or text sizes outside the lists above.', '- Don\'t add a second icon set or hand-drawn icons.', '');
  if (platforms?.length) L.push('## Theme files', '', ...platforms.map((p) => `- ${p}`), '');
  return L.join('\n');
}

const dim = (v) => ({ value: v, unit: 'px' });
const colourValue = (h) => { const x = h.replace('#', ''); const f = x.length === 3 ? x.split('').map((c) => c + c).join('') : x.slice(0, 6); return { colorSpace: 'srgb', components: [0, 2, 4].map((i) => Math.round((parseInt(f.slice(i, i + 2), 16) / 255) * 1000) / 1000), hex: '#' + f }; };
export function dtcg(s, mode = 'light') {
  const t = { $description: `${MARK}: design tokens written by Picker by LINE & STONE (DTCG format${mode === 'dark' ? ', dark colours' : ''}).` };
  t.color = {}; for (const n of roleNames(s)) { const v = s.colours[n][mode]; if (v) t.color[n] = { $type: 'color', $value: colourValue(v), ...(s.colours[n].use ? { $description: n === 'brand-soft' && (s.controls?.btn2 || 'outline') !== 'soft' ? String(s.colours[n].use).replace(/secondary buttons, /, '') : s.colours[n].use } : {}) }; }
  if (mode === 'dark') return t;
  t.spacing = Object.fromEntries(s.spacing.scale.map((v, i) => [spaceName(i), { $type: 'dimension', $value: dim(v) }]));
  t.radius = Object.fromEntries(Object.entries(s.radius.levels).map(([k, v]) => [k, { $type: 'dimension', $value: dim(v) }]));
  t['font-size'] = Object.fromEntries(Object.entries(typeRoles(s)).map(([k, v]) => [k, { $type: 'dimension', $value: dim(v) }]));
  t['font-family'] = { heading: { $type: 'fontFamily', $value: s.type.heading.split(',').map((x) => x.trim().replace(/^"|"$/g, '')) }, body: { $type: 'fontFamily', $value: s.type.body.split(',').map((x) => x.trim().replace(/^"|"$/g, '')) } };
  t.icon = { size: { $type: 'dimension', $value: dim(s.icons.size) }, stroke: { $type: 'dimension', $value: dim(s.icons.stroke) } };
  if (s.controlHeight) t['control-height'] = { $type: 'dimension', $value: dim(s.controlHeight) };
  if (s.controls) {
    t.state = Object.fromEntries(Object.entries(s.state).map(([k, v]) => [k, { $type: 'number', $value: v, $description: k === 'disabled' ? 'Opacity of a disabled control' : `Text-coloured overlay on ${k}` }]));
    t.duration = { fast: { $type: 'duration', $value: { value: s.motion.fast, unit: 'ms' } }, base: { $type: 'duration', $value: { value: s.motion.base, unit: 'ms' } } };
    t.easing = { standard: { $type: 'cubicBezier', $value: s.motion.ease } };
    t.control = { checkbox: { $type: 'dimension', $value: dim(s.size.check) }, 'switch-width': { $type: 'dimension', $value: dim(s.size.swW) }, 'switch-height': { $type: 'dimension', $value: dim(s.size.swH) }, avatar: { $type: 'dimension', $value: dim(s.size.avatar) } };
    t.$extensions = { 'com.lineandstone.controls': { ...s.controls } };
  }
  return t;
}

// Corner each component uses, as a number (full = 999 so it stays round at any size).
const COMP = ['button', 'input', 'card', 'tag', 'dialog', 'avatar', 'checkbox', 'menu', 'toast', 'tooltip', 'sheet'];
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
  L.push(`  --font-heading: ${s.type.heading};`, `  --font-heading-weight: ${s.type.heading_weight};`, `  --font-body: ${s.type.body};`, `  --shadow-sm: ${s.shadow.sm};`, `  --shadow-md: ${s.shadow.md};`, `  --icon-size: ${s.icons.size}px;`, `  --icon-stroke: ${s.icons.stroke};`, `  --overlay: ${s.overlay.light};`, ...(s.controlHeight ? [`  --control-height: ${s.controlHeight}px;`] : []), ...(s.controls ? [`  --state-hover: ${s.state.hover};`, `  --state-pressed: ${s.state.pressed};`, `  --state-disabled: ${s.state.disabled};`, `  --duration-fast: ${s.motion.fast}ms;`, `  --duration-base: ${s.motion.base}ms;`, `  --ease: cubic-bezier(${s.motion.ease.join(', ')});`, `  --checkbox-size: ${s.size.check}px;`, `  --switch-width: ${s.size.swW}px;`, `  --switch-height: ${s.size.swH}px;`, `  --avatar-size: ${s.size.avatar}px;`, `  --button-weight: ${s.controls.weight};`] : []), '}');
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
  const hf = firstFont(s.type.heading), bf = firstFont(s.type.body), sys = (f) => /system|sans-serif|^-apple|SF Pro Rounded|New York|ui-rounded|ui-serif/i.test(f), design = (f) => (/Rounded|ui-rounded/i.test(f) ? ', design: .rounded' : /New York|ui-serif/i.test(f) ? ', design: .serif' : '');
  for (const [k, v] of Object.entries(typeRoles(s))) { const head = ['heading', 'title', 'display'].includes(k), f = head ? hf : bf; const w = head ? ({ 400: '.regular', 500: '.medium', 600: '.semibold', 700: '.bold', 800: '.heavy' })[s.type.heading_weight] || '.semibold' : null; L.push(`    static let ${k}: Font = ${sys(f) ? `.system(size: ${v}${w ? `, weight: ${w}` : ''}${design(f)})` : `.custom("${f}", size: ${v})${w ? `.weight(${w})` : ''}`}`); }
  L.push('  }', `  static let iconSize: CGFloat = ${s.icons.size}`, `  static let iconStroke: CGFloat = ${s.icons.stroke}`, `  static let controlHeight: CGFloat = ${s.controlHeight || 44}`, ...(s.controls ? [`  static let pressedOpacity: Double = ${1 - s.state.pressed}`, `  static let disabledOpacity: Double = ${s.state.disabled}`, `  static let fast: Double = ${s.motion.fast / 1000}`, `  static let base: Double = ${s.motion.base / 1000}`, `  static let avatarSize: CGFloat = ${s.size.avatar}`] : []), '}', '');
  if (roleNames(s).some((n) => s.colours[n].dark && s.colours[n].light)) L.push('extension Color {', '  init(light: Color, dark: Color) {', '    self.init(UIColor { $0.userInterfaceStyle == .dark ? UIColor(dark) : UIColor(light) })', '  }', '}', '');
  return L.join('\n');
}
export function compose(s) {
  const L = [`// ${MARK}: Jetpack Compose theme written by Picker by LINE & STONE from DESIGN.md.`, 'package design', '', 'import androidx.compose.ui.graphics.Color', 'import androidx.compose.ui.unit.dp', 'import androidx.compose.ui.unit.sp', '', 'object LightColors {'];
  const kt = (h) => `Color(0xFF${h.replace('#', '').slice(0, 6).toUpperCase()})`;
  for (const n of roleNames(s)) if (s.colours[n].light) L.push(`    val ${camel(n)} = ${kt(s.colours[n].light)}`);
  L.push('}');
  if (s.dark) { L.push('', 'object DarkColors {'); for (const n of roleNames(s)) if (s.colours[n].dark) L.push(`    val ${camel(n)} = ${kt(s.colours[n].dark)}`); L.push('}'); }
  L.push('', 'object Space {', ...s.spacing.scale.map((v, i) => `    val s${i + 1} = ${v}.dp`), '}', '', 'object Radius {', ...['small', 'medium', 'large'].map((k) => `    val ${k} = ${s.radius.levels[k]}.dp`), ...COMP.map((c) => `    val ${c} = ${compRadius(s, c)}.dp`), '}', '', '// Shadows: offset y and blur in dp, colour alpha. Use with Modifier.shadow or a custom drop shadow.', 'object Shadow {', ...['sm', 'md'].map((k) => { const x = shadowOf(s.shadow[k]); return `    val ${k}Y = ${x.y}.dp; val ${k}Blur = ${x.blur}.dp; val ${k}Alpha = ${x.alpha}f`; }), '}', '', 'object TextSize {', ...Object.entries(typeRoles(s)).map(([k, v]) => `    val ${k} = ${v}.sp`), '}', '', `val IconSize = ${s.icons.size}.dp`, `val IconStroke = ${s.icons.stroke}.dp`, `val HeadingWeight = androidx.compose.ui.text.font.FontWeight(${s.type.heading_weight})`, `val ControlHeight = ${s.controlHeight || 48}.dp`, ...(s.controls ? [`const val DisabledAlpha = ${s.state.disabled}f`, `const val PressedAlpha = ${s.state.pressed}f`, `const val DurationFast = ${s.motion.fast}`, `const val DurationBase = ${s.motion.base}`, `val AvatarSize = ${s.size.avatar}.dp`] : []), '');
  return L.join('\n');
}
// What "Copy for your AI" puts on the clipboard. A project that already has a DESIGN.md keeps it: the new spec is saved
// next to it under its own name, so the user can compare and choose, and nothing is overwritten without a yes.
// What "Copy for your AI" puts on the clipboard. Tested 12-11: a spec that only *describes* changes can be saved and
// never applied (the founder's AI kept the old buttons and background). So for an existing app the prompt lists the
// visible changes up front, tells the AI to apply each one to every screen, and to report back change by change.
// steps about how to apply (search and replace, the closing search) go in the prompt only, not into DESIGN.md
const PROCESS = /^(Find and replace first|Last step: run this search)/;
// 12-12: failures were silent ("all applied") when a step was skipped; a short block to fill in makes them visible
const REPORT = '\n\nEnd your reply with this block, filled in (write "none" where there is nothing):\nPICKER REPORT\n- Search result: what the last search printed\n- Colours found that are not in the list: colour, where, what you used\n- Items not applied: item, why\n- Fixed for contrast or to keep things apart: element, what you used';
const applyList = (list) => (list.length ? `\n\nWhat must look different when you are done (change each one on every screen where it appears; leave everything else as it is):\n${list.map((x) => `- ${x}`).join('\n')}` : '');
export function handoff(s, { existing = false, files = [] } = {}) {
  const f = `DESIGN-${s.slug}.md`, have = files.length ? ` The theme files (${files.join(', ')}) come with it; save them under design/.` : '';
  const changes = (s.changes || []).filter((x) => !/^Added |worked out/.test(x));
  const steps = existing
    ? [`Save the spec below as ${f} in the project root.${have}`,
      'If there is already a DESIGN.md or another DESIGN-*.md: tell me in two or three lines how they differ and ask which one to use. Once I say to use this one (or if there is no other spec), copy it to DESIGN.md.',
      'Apply it: update the theme (CSS variables, Tailwind config, Theme.swift / Theme.kt, or the design tool\'s styles), then every screen that uses those values. Saving the file is not enough; the screens must change.',
      changes.length ? 'Then go through the list "What must look different" below, one item at a time, and tell me for each item which screens now show it. The values "read as … now" are what we read from the project and can be wrong: if what you see differs, still change that kind of element and tell me what it really was. If an item could not be applied, say why.' : 'Then tell me which screens changed.',
      'Do not redesign anything that is not on the list.']
    : [`Save the spec below as ${f} in the project root, and copy it to DESIGN.md if there is none yet.${have}`, 'Create the theme from it (CSS variables, Tailwind theme, or the SwiftUI / Compose theme) before building any screen.', 'Follow it for every screen you build.'];
  return `Here is a design spec for this project, set in Picker by LINE & STONE.\n\n${steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}${existing ? applyList(changes) + (changes.length ? REPORT : '') : ''}\n\n----- ${f} -----\n${designMd(s, files, { tokens: files.some((x) => /tokens/.test(x)) ? 'design/tokens.json' : null })}`;
}
// Several platforms: one DESIGN file per platform, all from the same brand style.
function lvl(s, v, dflt) {
  if (['small', 'medium', 'large', 'full'].includes(v)) return v;
  if (typeof v === 'number') { if (v >= 999) return 'full'; const hit = Object.entries(s.radius.levels || {}).find(([, x]) => x === v); if (hit) return hit[0]; }
  return dflt;
}
function fontName(s) { const f = String(s.type.body || ''); return /apple-system|SF Pro/.test(f) ? 'SF Pro (system font)' : /Roboto/.test(f) ? 'Roboto' : (f.split(',')[0] || '').replace(/"/g, '').trim() || 'the system font'; }
export function handoffMany(list, { existing = false } = {}) {
  if (list.length === 1) return handoff(list[0], { existing });
  const names = list.map((s) => `DESIGN-${s.slug}.md for ${PLATFORMS[s.platform]?.name || 'Web'}`);
  const changes = [...new Set(list.flatMap((s) => s.changes || []))].filter((x) => !/^Added |worked out/.test(x));
  const steps = [`These are ${list.length} specs for the same product, one per platform: ${names.join(', ')}. They share one brand style: the same colours and icons, and the same look for corners, type and controls in each platform's own sizes. Each file is complete on its own, and some values differ between them on purpose: ${list.map((s) => `${PLATFORMS[s.platform]?.name || 'Web'} uses ${fontName(s)} and ${s.controlHeight || ''} ${PLATFORMS[s.platform]?.unit || 'px'} buttons`).join('; ')}. That is not a conflict: when you build for one platform, read only that platform's file and never take a value from another file.`,
    'Save each file in the root of that platform\'s app (in a single repository, save them all in the root). If a DESIGN.md or DESIGN-*.md is already there: tell me in two or three lines how they differ and ask which one to use.',
    existing ? 'Once I say to use these, apply them: update each app\'s theme (CSS variables or Tailwind config, Theme.swift, Theme.kt), then every screen that uses those values. Saving the files is not enough; the screens must change. Then go through "What must look different" below one item at a time and tell me, per platform, which screens now show it. Do not redesign anything else.' : 'Create each app\'s theme from its spec (CSS variables or Tailwind, Theme.swift, Theme.kt) before building any screen, and follow it for every screen.'];
  return `Here are design specs for this project, set in Picker by LINE & STONE.\n\n${steps.map((x, i) => `${i + 1}. ${x}`).join('\n')}${existing ? applyList(changes) + (changes.length ? REPORT : '') : ''}\n\n` + list.map((s) => `----- DESIGN-${s.slug}.md -----\n${designMd(s, [PLATFORMS[s.platform]?.theme || 'design/theme.css'], { tokens: null })}`).join('\n\n');
}
export function agentRules(s) {
  const tr = typeRoles(s);
  return [`<!-- ${MARK} -->`, '## Design', '', 'Follow DESIGN.md for every UI change (colours by role, spacing, corners, type, icons).', `- Colours: only the roles in DESIGN.md${roleNames(s).length ? ` (${roleNames(s).join(', ')})` : ''}; no raw colour values.`, `- Spacing: ${s.spacing.scale.join(', ')}. Corners: ${s.radius.style} (small ${s.radius.levels.small}, medium ${s.radius.levels.medium}, large ${s.radius.levels.large}). Text: ${Object.values(tr).join(', ')}.`, ...(s.controls ? ['- Controls (buttons, fields, checkboxes, switches, tabs, menus, dialogs): follow "## Controls" in DESIGN.md, with every state.'] : []), `- Icons: only ${s.icons.library === 'lineandstone' ? 'LINE & STONE (use Picker to find and add them)' : s.icons.library === 'current' ? 'the icon set this project already uses' : s.icons.library}, ${s.icons.size}px, stroke ${s.icons.stroke}.`, `<!-- /${MARK} -->`, ''].join('\n');
}
