// Project design spec ("style spec"): Picker reads the project's own code and writes down its style as a small
// spec the user can read and approve: icon library, colours and what they are for, spacing scale, corner radius per
// kind of element, font sizes. After the user confirms, every check and fix follows this spec.
// Runs on this computer. The spec is a list of generic assets ({ asset_type, ... }) so new asset types and Team
// sharing fit the same shape. Colour values stay on this computer.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { scanProject } from './scan.js';
import { inferStyle, describe as describeIcons } from './style.js';
import { scanTokens, readPalette, countBy, parseColor, deltaE, lab, formatLike, writeLength, key, apply } from './tokens.js';

const DIR = '.picker', FILE = 'style.json', DRAFT = 'style.draft.json', MD = 'STYLE.md', PREVIEW = 'preview.html';
const rootOf = (p) => resolve(p || process.cwd());
const read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
// Recommended kits: ready-made colour + token sets (generic assets). Base kits are free recommendations; full style
// kits come with LINE & STONE packs. A kit never replaces the project's status colours.
const KITS = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'kits');
export const kits = () => { try { return readdirSync(KITS).filter((f) => f.endsWith('.json')).map((f) => read(join(KITS, f))).filter(Boolean); } catch { return []; } };
export function applyKit(spec, kit) {
  const keep = spec.assets.filter((a) => a.asset_type === 'icon' || (a.asset_type === 'color' && ['danger', 'warning', 'success', 'info'].includes(a.purpose)) || (a.asset_type === 'color' && a.mode === 'dark'));
  const types = new Set(kit.assets.map((a) => a.asset_type));
  const rest = spec.assets.filter((a) => !keep.includes(a) && !types.has(a.asset_type));
  return { ...spec, source: `kit ${kit.id}`, kit: kit.id, assets: [...keep, ...kit.assets.filter((a) => !(a.asset_type === 'color' && keep.some((k) => k.purpose && k.purpose === a.purpose))), ...rest] };
}
export const loadSpec = (root) => read(join(root, DIR, FILE));

// ---------- reading the spec from the code ----------
const NAMES_BY_PURPOSE = { brand: 'brand', 'brand-2': 'brand-2', danger: 'danger', warning: 'warning', success: 'success', info: 'info' };
function colourAssets(uses) {
  const pal = readPalette(uses), out = [], taken = new Set();
  const L = (v) => lab(parseColor(v))[0];
  for (const p of pal.sort((a, b) => b.uses - a.uses)) {
    let name = p.purpose ? NAMES_BY_PURPOSE[p.purpose] : null;
    if (!name) {
      const roles = countBy(uses.filter((u) => u.kind === 'color' && key(u.color) === p.value && u.role), (u) => u.role);
      const role = roles[0]?.[0] || (L(p.value) > 85 ? 'surface' : L(p.value) < 30 ? 'text' : 'accent');
      name = role === 'text' && L(p.value) > 35 && L(p.value) < 70 ? 'text-muted' : role;
    }
    if (p.mode === 'dark') name = 'dark-' + name;
    let n = name, i = 2; while (taken.has(n)) n = `${name}-shade${i > 2 ? i - 1 : ''}`, i++; taken.add(n);
    out.push({ asset_type: 'color', name: n, value: p.value, purpose: p.purpose || null, mode: p.mode || 'light', uses: p.uses });
  }
  // no colour is named brand: the most-used saturated colour is the brand colour (the user can change it)
  if (!out.some((c) => c.purpose === 'brand')) {
    const C = (v) => { const [, a, b] = lab(parseColor(v)); return Math.hypot(a, b); };
    const b = out.filter((c) => c.mode === 'light' && !c.purpose && C(c.value) > 30).sort((x, y) => y.uses - x.uses)[0];
    if (b) { b.purpose = 'brand'; b.name = 'brand'; b.inferred = true; }
  }
  return out;
}
function scaleOf(values, { join = 1, min = 2, max = 8 } = {}) {
  const counts = countBy(values.filter((v) => v > 0 && v < 999), (v) => v), scale = [];
  for (const [v, n] of counts) { if (scale.length >= max) break; if (n < min && scale.length >= 3) continue; if (!scale.some((s) => Math.abs(s - v) <= join)) scale.push(+v); }
  return scale.sort((a, b) => a - b);
}
export function readSpec(root) {
  const icons = inferStyle(scanProject(root)), t = scanTokens(root).uses;
  const spaces = t.filter((u) => u.kind === 'spacing').map((u) => Math.abs(u.px));
  const on8 = spaces.filter((v) => v <= 2 || v % 8 === 0).length;
  const grid = spaces.length && on8 / spaces.length >= 0.8 ? 8 : 4; // 4px unless the project clearly works on 8; AI slips (10, 14, 18) are not a grid
  const radii = t.filter((u) => u.kind === 'radius' && u.px != null && u.px > 0);
  const byComp = {};
  for (const [c] of countBy(radii.filter((u) => u.component), (u) => u.component)) byComp[c] = +countBy(radii.filter((u) => u.component === c), (u) => (u.px >= 999 ? 9999 : u.px))[0][0];
  const fonts = t.filter((u) => u.kind === 'font' && u.px).map((u) => u.px);
  const assets = [];
  if (icons) assets.push({ asset_type: 'icon', ...icons });
  assets.push(...colourAssets(t));
  if (spaces.length) assets.push({ asset_type: 'spacing', grid, scale: scaleOf(spaces.filter((v) => v > 2 && v % grid === 0), { join: 0, max: 10 }) });
  if (radii.length) assets.push({ asset_type: 'radius', default: +countBy(radii.filter((u) => u.px < 999), (u) => u.px)[0]?.[0] || null, components: byComp });
  if (fonts.length) assets.push({ asset_type: 'font-size', scale: scaleOf(fonts, { join: 1, max: 8 }) });
  return { schema: 'picker-style/1', source: 'read from this project', assets };
}

// ---------- the user's changes in plain words ----------
// e.g. { brand: '#0f766e' }, { 'radius.button': 10 }, { 'spacing.grid': 8 }, { 'icon.library': 'lucide' }
export function edit(spec, changes = {}) {
  const s = JSON.parse(JSON.stringify(spec));
  for (const [k, v] of Object.entries(changes)) {
    const [type, field] = k.includes('.') ? k.split('.') : [null, k];
    if (!type || type === 'color') {
      const c = parseColor(String(v)); if (!c) continue;
      const a = s.assets.find((x) => x.asset_type === 'color' && (x.name === field || x.purpose === field));
      if (a) a.value = key(c); else s.assets.push({ asset_type: 'color', name: field, value: key(c), purpose: NAMES_BY_PURPOSE[field] || null, mode: 'light', uses: 0 });
    } else if (type === 'radius') { const a = s.assets.find((x) => x.asset_type === 'radius') || (s.assets.push({ asset_type: 'radius', components: {} }), s.assets.at(-1)); if (field === 'default') a.default = +v; else a.components[field] = +v; }
    else if (type === 'spacing') { const a = s.assets.find((x) => x.asset_type === 'spacing'); if (a && field === 'grid') { a.grid = +v; a.scale = a.scale.map((x) => Math.max(+v, Math.round(x / +v) * +v)).filter((x, i, arr) => arr.indexOf(x) === i); } }
    else if (type === 'icon') { const a = s.assets.find((x) => x.asset_type === 'icon') || (s.assets.unshift({ asset_type: 'icon' }), s.assets[0]); a[field] = field === 'library' ? String(v) : +v; }
  }
  return s;
}

// ---------- describing it: one line, a readable file, an AI rule ----------
const get = (s, t) => s.assets.find((a) => a.asset_type === t);
const colours = (s, mode = 'light') => s.assets.filter((a) => a.asset_type === 'color' && a.mode === mode);
export function summary(s) {
  const ic = get(s, 'icon'), sp = get(s, 'spacing'), r = get(s, 'radius'), f = get(s, 'font-size');
  const named = colours(s).filter((c) => c.purpose).map((c) => c.name);
  return [ic && `icons ${describeIcons(ic)}`, `${colours(s).length} colours${named.length ? ` (${named.join(', ')})` : ''}`, sp && `spacing on a ${sp.grid}px grid`,
    r && `corners ${Object.entries(r.components).map(([k, v]) => `${k} ${v >= 999 ? 'round' : v + 'px'}`).join(', ') || r.default + 'px'}`, f && `${f.scale.length} font sizes`].filter(Boolean).join('; ');
}
export function markdown(s) {
  const ic = get(s, 'icon'), sp = get(s, 'spacing'), r = get(s, 'radius'), f = get(s, 'font-size'), L = [];
  L.push('# Project style', '', 'Written by Picker from this project\'s own code and confirmed by you. AI assistants: follow it for every UI change.', '');
  if (ic) L.push('## Icons', `- Library: ${ic.library}${ic.size ? `, size ${ic.size}px` : ''}${ic.strokeWidth ? `, stroke ${ic.strokeWidth}` : ''}`, '');
  for (const mode of ['light', 'dark']) {
    const cs = colours(s, mode); if (!cs.length) continue;
    L.push(`## Colours${mode === 'dark' ? ' (dark theme)' : ''}`, ...cs.map((c) => `- ${c.name}: ${c.value}${c.purpose ? ` — use only for ${c.purpose === 'brand-2' ? 'the second brand colour' : c.purpose}` : ''}`), '');
  }
  if (sp) L.push('## Spacing', `- Use multiples of ${sp.grid}px. Common steps: ${sp.scale.join(', ')}px`, '');
  if (r) L.push('## Corner radius', ...Object.entries(r.components).map(([k, v]) => `- ${k}: ${v >= 999 ? 'fully round' : v + 'px'}`), r.default ? `- anything else: ${r.default}px` : '', '');
  if (f) L.push('## Font sizes', `- Use only: ${f.scale.join(', ')}px`, '');
  L.push('Do not add new colours, radii or font sizes without asking. Status colours (danger, warning, success, info) keep their meaning.');
  return L.filter((x, i, a) => !(x === '' && a[i - 1] === '')).join('\n') + '\n';
}
const BEGIN = '<!-- picker:style -->', END = '<!-- /picker:style -->';
function writeRule(root, s) {
  const f = join(root, 'CLAUDE.md'), block = `${BEGIN}\n## Project style (kept by Picker)\nFollow .picker/STYLE.md for icons, colours, spacing, corner radius and font sizes. Summary: ${summary(s)}.\n${END}`;
  const old = existsSync(f) ? readFileSync(f, 'utf8') : '';
  const next = old.includes(BEGIN) ? old.replace(new RegExp(`${BEGIN}[\\s\\S]*?${END}`), block) : (old ? old.trimEnd() + '\n\n' : '') + block + '\n';
  writeFileSync(f, next); return 'CLAUDE.md';
}

// ---------- the preview: the spec applied to a real screen, not a list of swatches ----------
export function previewHtml(s) {
  const c = (n, fb) => (colours(s).find((x) => x.name === n || x.purpose === n) || {}).value || fb;
  const L = (v) => lab(parseColor(v))[0];
  const light = colours(s).filter((x) => !x.purpose), bySurface = light.filter((x) => L(x.value) > 85 && !x.name.startsWith('border')).sort((a, b) => L(b.value) - L(a.value));
  const text = light.filter((x) => L(x.value) < 30).sort((a, b) => b.uses - a.uses)[0]?.value || '#1a1a1a';
  const muted = light.find((x) => x.name.startsWith('text-muted'))?.value || '#6b6b6b';
  const page = bySurface[1]?.value || bySurface[0]?.value || '#f7f7f7', card = bySurface[0]?.value || '#ffffff';
  const line = colours(s).find((x) => x.name.startsWith('border'))?.value || '#e5e5e5';
  const r = get(s, 'radius') || { components: {} }, rad = (k) => { const v = r.components[k] ?? r.default ?? 8; return v >= 999 ? 999 : v; };
  const sp = get(s, 'spacing') || { grid: 4 }, g = sp.grid, f = (get(s, 'font-size') || { scale: [12, 14, 16, 20, 24] }).scale;
  // body = the size closest to 16px; small = the next size down; headings = the sizes above
  const bodyI = f.reduce((a, v, i) => (Math.abs(v - 16) < Math.abs(f[a] - 16) ? i : a), 0);
  const fsz = { small: f[Math.max(0, bodyI - 1)], body: f[bodyI], h2: f[Math.min(f.length - 1, bodyI + 1)], h1: f[f.length - 1] };
  const fs = (i) => [fsz.small, fsz.small, fsz.body, fsz.h2][i] ?? fsz.h1;
  const brand = c('brand', '#2f6fed'), brand2 = c('brand-2', null), ic = get(s, 'icon');
  return `<!doctype html><meta charset="utf-8"><title>Project style preview</title><style>
body{margin:0;background:${page};color:${text};font:${fs(2)}px/1.5 system-ui,sans-serif}
.top{display:flex;align-items:center;gap:${g * 6}px;padding:${g * 4}px ${g * 8}px;background:${card};border-bottom:1px solid ${line}}
.top b{color:${brand}}.top a{color:${muted};font-size:${fs(1)}px}main{max-width:640px;margin:0 auto;padding:${g * 8}px ${g * 5}px}
h1{font-size:${fsz.h1}px;margin:0 0 ${g}px}.sub{color:${muted};margin:0 0 ${g * 6}px}
.card{background:${card};border:1px solid ${line};border-radius:${rad('card')}px;padding:${g * 6}px;margin-bottom:${g * 4}px}
h2{font-size:${fs(3)}px;margin:0 0 ${g * 3}px}label{display:block;font-size:${fs(1)}px;color:${muted};margin-bottom:${g * 3}px}
input{display:block;width:100%;box-sizing:border-box;margin-top:${g}px;padding:${g * 2}px ${g * 3}px;border:1px solid ${line};border-radius:${rad('input')}px;font:inherit;color:${text};background:${card}}
.row{display:flex;gap:${g * 2}px;align-items:center;flex-wrap:wrap}button{border:0;border-radius:${rad('button')}px;padding:${g * 2}px ${g * 4}px;font:600 ${fs(1)}px system-ui;cursor:pointer}
.p{background:${brand};color:#fff}.s{background:transparent;border:1px solid ${line};color:${text}}
.badge{border-radius:${rad('badge')}px;padding:${g / 2}px ${g * 2}px;font-size:${fs(0)}px;background:${brand2 || brand};color:#fff}
.msg{font-size:${fs(1)}px;margin:${g * 2}px 0 0}.note{font:${fs(0)}px system-ui;color:${muted};text-align:center;padding:${g * 4}px}
</style><div class="top"><b>Your product</b><a>Overview</a><a>Projects</a><a>Settings</a></div><main>
<h1>Settings</h1><p class="sub">A sample screen drawn with your project's style, to judge it in use.</p>
<div class="card"><h2>Profile <span class="badge">New</span></h2><label>Name<input value="Alex Chen"></label><label>Email<input value="alex@example.com"></label>
<div class="row"><button class="p">Save changes</button><button class="s">Cancel</button></div>
${c('success', null) ? `<p class="msg" style="color:${c('success')}">Saved.</p>` : ''}${c('danger', null) ? `<p class="msg" style="color:${c('danger')}">This email is already in use.</p>` : ''}${c('warning', null) ? `<p class="msg" style="color:${c('warning')}">Your trial ends in 3 days.</p>` : ''}</div>
<p class="note">Icons: ${ic ? describeIcons(ic) : 'not set'} · ${summary(s)}</p></main>`;
}

// ---------- tools ----------
export function proposeStyle({ path, changes } = {}) {
  const root = rootOf(path), dir = join(root, DIR);
  let s = changes && read(join(dir, DRAFT)) ? read(join(dir, DRAFT)) : readSpec(root);
  if (changes && changes.kit) { const k = kits().find((x) => x.id === changes.kit); if (k) s = applyKit(readSpec(root), k); const { kit, ...rest } = changes; changes = Object.keys(rest).length ? rest : null; }
  if (changes) s = edit(s, changes);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, DRAFT), JSON.stringify(s, null, 2) + '\n');
  writeFileSync(join(dir, PREVIEW), previewHtml(s));
  // the same sample screen in each recommended kit, so the user compares whole screens, not swatches
  const base = s.kit ? readSpec(root) : s;
  const recommended = kits().filter((k) => k.id !== s.kit).map((k) => { const f = join(DIR, `preview-${k.id}.html`); writeFileSync(join(root, f), previewHtml(applyKit(base, k))); return { kit: k.id, title: k.title, free: !!k.free, preview: f }; });
  return {
    summary: s.kit ? `Project style from the ${s.kit} kit (status colours kept from your project): ${summary(s)}.` : `Picker read this project's style: ${summary(s)}.`,
    preview: join(DIR, PREVIEW), spec: s, recommended,
    optional: recommended.length ? 'Optionally mention once that a recommended look is available (show its preview); the user can ignore it. To use it, call propose_style with changes {"kit":"<id>"}.' : undefined,
    next: 'Show the user the summary line and open or describe the preview (a sample screen in this style). Ask once: "Keep this as the project style?" If they want one thing different, call propose_style again with changes (e.g. {"brand":"#0f766e"} or {"radius.button":10}). When they agree, call confirm_style.',
  };
}
export function confirmStyle({ path, rule = true } = {}) {
  const root = rootOf(path), dir = join(root, DIR), s = read(join(dir, DRAFT)) || readSpec(root);
  s.confirmed = new Date().toISOString().slice(0, 10);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, FILE), JSON.stringify(s, null, 2) + '\n');
  writeFileSync(join(dir, MD), markdown(s));
  const wrote = [join(DIR, FILE), join(DIR, MD)];
  if (rule) wrote.push(writeRule(root, s));
  return { summary: `Saved the project style. From now on Picker checks every change against it.`, files: wrote, next: 'Tell the user in one line. Then run check_style to see what in the project does not follow the style yet.' };
}

// ---------- checking and fixing against the confirmed spec ----------
export function checkAgainst(uses, s) {
  const issues = [], sp = get(s, 'spacing'), r = get(s, 'radius'), f = get(s, 'font-size');
  const pal = s.assets.filter((a) => a.asset_type === 'color').map((a) => ({ ...a, color: parseColor(a.value) }));
  for (const u of uses) {
    const base = { file: u.file, line: u.line, index: u.index, kind: u.kind, found: u.raw };
    if (u.kind === 'color' && !u.def) {
      const P = pal.filter((p) => p.mode === (u.mode || 'light')); if (!P.length) continue;
      const k = key(u.color); if (P.some((p) => p.value === k)) continue;
      const want = u.purpose && P.find((p) => p.purpose === u.purpose);
      const near = P.reduce((a, p) => (deltaE(p.color, u.color) < deltaE(a.color, u.color) ? p : a));
      if (want) issues.push({ ...base, fix: formatLike(u.raw, want.color, u.color.a), why: `this project's ${u.purpose} colour is ${want.value}` });
      else if (deltaE(near.color, u.color) < 6) issues.push({ ...base, fix: formatLike(u.raw, near.color, u.color.a), why: `almost the same as ${near.name} ${near.value}` });
      else if (u.color.a === 1 && !u.purpose) issues.push({ ...base, fix: null, why: 'a colour that is not in the project style' });
    } else if (u.kind === 'spacing' && sp && Math.abs(u.px) > 2 && Math.abs(u.px) % sp.grid) {
      const to = Math.sign(u.px) * Math.max(sp.grid, Math.round(Math.abs(u.px) / sp.grid) * sp.grid);
      issues.push({ ...base, fix: writeLength(u, to), why: `spacing is on a ${sp.grid}px grid` });
    } else if (u.kind === 'radius' && r && u.px > 0 && u.px < 999) {
      const want = u.component ? r.components[u.component] : null;
      if (want != null && want !== u.px && want < 999) issues.push({ ...base, fix: writeLength(u, want), why: `${u.component} corners are ${want}px` });
    } else if (u.kind === 'font' && f && f.scale.length && !f.scale.includes(u.px)) {
      const to = f.scale.reduce((a, v) => (Math.abs(v - u.px) < Math.abs(a - u.px) ? v : a));
      issues.push({ ...base, fix: Math.abs(to - u.px) <= 2 ? writeLength(u, to) : null, why: `font sizes are ${f.scale.join(', ')}px` });
    }
  }
  return issues;
}
export function checkStyle({ path, files } = {}) {
  const root = rootOf(path), s = loadSpec(root);
  if (!s) return { summary: 'This project has no confirmed style yet.', next: 'Call propose_style, show the user the result and ask once whether to keep it.' };
  let uses = scanTokens(root).uses;
  if (Array.isArray(files) && files.length) uses = uses.filter((u) => files.some((f) => u.file === f || u.file.endsWith('/' + f)));
  const issues = checkAgainst(uses, s);
  if (!issues.length) return { summary: 'Everything follows the project style.' };
  const fixable = issues.filter((i) => i.fix).length;
  return { summary: `${issues.length} place${issues.length > 1 ? 's do' : ' does'} not follow the project style; Picker can fix ${fixable}${issues.length - fixable ? `, ${issues.length - fixable} need a decision` : ''}.`, issues,
    next: 'Tell the user the summary in one line and offer to fix. If they agree, call fix_style. Places without a fix: ask the user once whether each is intended.' };
}
export function fixStyle({ path, files } = {}) {
  const root = rootOf(path), s = loadSpec(root);
  if (!s) return { summary: 'This project has no confirmed style yet.', next: 'Call propose_style first.' };
  let uses = scanTokens(root).uses;
  if (Array.isArray(files) && files.length) uses = uses.filter((u) => files.some((f) => u.file === f || u.file.endsWith('/' + f)));
  const fixes = checkAgainst(uses, s).filter((i) => i.fix).map((i) => ({ file: i.file, index: i.index, from: i.found, to: i.fix }));
  const r = apply(root, fixes);
  return { summary: `Fixed ${fixes.length} place${fixes.length === 1 ? '' : 's'} in ${r.files.length} file${r.files.length === 1 ? '' : 's'}.${r.skipped.length ? ` Skipped ${r.skipped.length} changed file(s); run again.` : ''}`, files: r.files };
}
