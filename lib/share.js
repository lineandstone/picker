// What the share card needs (founder 12-06): the card is drawn in the user's own style, says what changed most, and
// is offered only at three moments. Everything here is read and worked out on this computer; nothing is sent.
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, dirname, resolve, relative, extname, sep } from 'node:path';
import { execFileSync } from 'node:child_process';
import { read as readTimeline } from './timeline.js';

const DIR = '.picker';
const json = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };

// ---------- the project's style, for drawing ----------
const hex = (v) => { const m = String(v || '').trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return null; const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return '#' + h.toLowerCase(); };
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lum = (h) => { const [r, g, b] = rgb(h).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const mix = (a, b, t) => '#' + rgb(a).map((c, i) => Math.round((c * (1 - t) + rgb(b)[i] * t) * 255).toString(16).padStart(2, '0')).join('');

// CSS files of the project (bounded), for font families and the font files they load
function cssFiles(root, max = 200) {
  const out = []; const walk = (d, depth) => { if (depth > 6 || out.length >= max) return; let es = []; try { es = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { if (out.length >= max) return; const f = join(d, e.name);
      if (e.isDirectory()) { if (!/^(\.|node_modules$|dist$|build$|out$|vendor$|coverage$)/.test(e.name)) walk(f, depth + 1); }
      else if (/\.(css|scss|sass|less)$/i.test(e.name)) { try { if (statSync(f).size < 800e3) out.push(f); } catch {} } } };
  walk(root, 0); return out;
}
const FONT_EXT = /\.(woff2?|ttf|otf)$/i;
// font-family from a rule body: font-family, or the family part of the font shorthand
const familyOf = (body) => { const f = (body.match(/(?:^|;)\s*font-family\s*:\s*([^;]+)/i) || [])[1]; if (f) return f.trim().replace(/\s*!important$/, '');
  const sh = (body.match(/(?:^|;)\s*font\s*:\s*([^;]+)/i) || [])[1]; if (!sh) return null; const m = sh.match(/\d[\d.]*(px|rem|em|%|pt)(\s*\/\s*[\d.]+\w*)?\s+(.+)$/); return m ? m[3].trim().replace(/\s*!important$/, '') : null; };
function cssStyle(root) {
  const rules = [], faces = [], vars = {};
  for (const f of cssFiles(root)) {
    let t; try { t = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''); } catch { continue; }
    for (const m of t.matchAll(/@font-face\s*{([^}]*)}/gi)) {
      const fam = (m[1].match(/font-family\s*:\s*([^;]+)/i) || [])[1], src = [...m[1].matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)].map((u) => u[1]).find((u) => FONT_EXT.test(u.split(/[?#]/)[0]));
      if (!fam || !src || /^(https?:|data:|\/\/)/i.test(src)) continue;
      const clean = src.split(/[?#]/)[0], abs = clean.startsWith('/') ? resolve(root, '.' + clean) : resolve(dirname(f), clean);
      if (!abs.startsWith(resolve(root) + sep) || !existsSync(abs)) continue;
      faces.push({ family: fam.trim().replace(/^['"]|['"]$/g, ''), weight: ((m[1].match(/font-weight\s*:\s*([^;]+)/i) || [])[1] || '400').trim(), style: ((m[1].match(/font-style\s*:\s*([^;]+)/i) || [])[1] || 'normal').trim(), file: abs });
    }
    for (const m of t.replace(/@font-face\s*{[^}]*}/gi, '').matchAll(/([^{}]+){([^{}]*)}/g)) {
      const sel = m[1].trim(), body = m[2];
      // light-mode variables only (the first :root block that is not a dark theme)
      if (/^:root$/.test(sel)) for (const v of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+)/g)) if (!(v[1] in vars)) vars[v[1]] = v[2].trim();
      if (/dark|@media/i.test(sel)) continue;
      rules.push({ sel, body, family: familyOf(body), weight: ((body.match(/font-weight\s*:\s*([^;]+)/i) || [])[1] || '').trim() });
    }
  }
  const val = (x) => { let v = String(x || '').trim(); for (let i = 0; i < 4; i++) { const m = v.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*([^)]+))?\)$/); if (!m) break; v = (vars[m[1]] ?? m[2] ?? '').trim(); } return hex(v); };
  const prop = (r, re) => r && (r.body.match(re) || [])[1];
  const bodyRule = rules.find((r) => /(^|[\s,])body\b/.test(r.sel) && /background|color/.test(r.body)) || rules.find((r) => /(^|[\s,])html\b/.test(r.sel) && /background/.test(r.body));
  const pickFam = (re) => rules.find((r) => r.family && re.test(r.sel));
  const body = pickFam(/(^|[\s,])(body|html|:root)\b/) || rules.find((r) => r.family), head = pickFam(/(^|[\s,])h1\b/) || pickFam(/(^|[\s,])h[1-3]\b|head(ing|line)|title|display|serif/i) || body;
  const byVar = (re) => { const k = Object.keys(vars).find((n) => re.test(n)); return k ? val(vars[k]) : null; };
  return {
    font: body ? body.family : null, heading: head ? head.family : null, headingWeight: head && head.weight ? head.weight : null, faces: faces.slice(0, 8),
    bg: val(prop(bodyRule, /background(?:-color)?\s*:\s*([^;]+)/i)), text: val(prop(bodyRule, /(?:^|;)\s*color\s*:\s*([^;]+)/i)),
    surface: byVar(/^--(panel|surface|card)$/), muted: byVar(/^--(muted|text-muted|subtle|secondary)$/), accent: byVar(/^--(brand|accent|primary)$/),
  };
}
export function styleOf(root) {
  const s = json(join(root, DIR, 'style.json'), null); if (!s) return null;
  const cols = (s.assets || []).filter((a) => a.asset_type === 'color' && (a.mode || 'light') === 'light' && hex(a.value));
  const by = (re) => cols.find((a) => re.test(a.name || '') || re.test(a.purpose || ''));
  const c = cssStyle(root), good = (a, b) => a && b && contrast(a, b) >= 4.5;
  // the page's own body colours first; the style's roles only where the CSS does not say (and only if readable)
  let bg = c.bg || hex((by(/^(background|bg|page|paper|canvas)$/i) || by(/^surface$/i) || {}).value) || '#ffffff';
  let text = good(c.text, bg) ? c.text : [hex((by(/^(text|ink|fg|foreground|body)$/i) || {}).value), ...cols.map((a) => hex(a.value))].filter(Boolean).sort((x, y) => contrast(y, bg) - contrast(x, bg))[0] || (lum(bg) < 0.4 ? '#ffffff' : '#111111');
  const surface = c.surface || hex((by(/^(surface|card|panel|raised)$/i) || {}).value);
  const accent = c.accent || hex((by(/^(brand|accent|primary)$/i) || cols.find((a) => a.purpose === 'brand') || {}).value) || text;
  const muted = c.muted && contrast(c.muted, bg) >= 3 ? c.muted : mix(text, bg, 0.4);
  const f = c;
  const rad = (s.assets || []).find((a) => a.asset_type === 'radius') || {};
  return {
    bg, surface: surface && surface !== bg ? surface : mix(bg, text, lum(bg) < 0.4 ? 0.08 : 0.04), text, muted, accent,
    onAccent: contrast('#ffffff', accent) >= contrast(text, accent) ? '#ffffff' : text,
    font: f.font, heading: f.heading, headingWeight: f.headingWeight, radius: (rad.components && (rad.components.card || rad.components.button)) || rad.default || 12,
    dark: lum(bg) < 0.4, swatches: [...new Set(cols.map((a) => hex(a.value)))].slice(0, 8),
    fonts: f.faces.map((x, i) => ({ family: x.family, weight: x.weight, style: x.style, n: i, ext: extname(x.file).slice(1).toLowerCase(), file: x.file })),
  };
}
// the page gets fonts by address only when Picker serves it (lib/live.js); file paths never go in the page
export const forPage = (st, fontUrl) => st && { ...st, fonts: st.fonts.map(({ file, n, ext, ...x }) => ({ ...x, url: fontUrl ? `${fontUrl}/${n}.${ext}` : null })) };

// ---------- the three moments, each once per project ----------
const MOM = (root) => join(root, DIR, 'moments.json');
const day = (iso) => iso.slice(0, 10);
function tags(root) { try { return execFileSync('git', ['-C', root, 'tag', '--list', 'v*'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean); } catch { return []; } }
// report: the run's report (fixed, totals) or null for the timeline; launch: the user said they are launching
export function moment(root, { report = null, launch = false } = {}) {
  const m = json(MOM(root), {}), save = () => { try { writeFileSync(MOM(root), JSON.stringify(m, null, 1)); } catch {} };
  // a new release tag since Picker last looked
  const t = tags(root), known = m.tags || null; m.tags = t;
  const newTag = known && t.some((x) => !known.includes(x));
  if (!m.launch && (launch || newTag)) { m.launch = new Date().toISOString(); save(); return { kind: 'launch' }; }
  if (report && !m.first) {
    const n = (o) => Object.values(o || {}).reduce((a, b) => a + b, 0), before = n(report.totals?.before), after = n(report.totals?.after);
    if ((report.fixed || []).length >= 5 && after <= before / 2) { m.first = new Date().toISOString(); save(); return { kind: 'first' }; }
  }
  // clean checks on consecutive days, ending today
  const ev = readTimeline(root).filter((e) => e.type === 'check'), days = new Map();
  for (const e of ev) { const d = day(e.at); days.set(d, (days.get(d) ?? true) && !!e.ok); }
  let streak = 0, checks = 0; const d0 = new Date();
  for (let i = 0; ; i++) { const d = day(new Date(d0 - i * 864e5).toISOString()); if (!days.get(d)) break; streak++; checks += ev.filter((e) => day(e.at) === d).length; }
  const level = [100, 30, 7].find((x) => streak >= x);
  if (level && !(m.streak || []).includes(level)) { m.streak = [...(m.streak || []), level]; m.streakAt = new Date().toISOString(); save(); return { kind: 'streak', days: level, checks }; }
  save(); return null;
}

// the latest moment of the last day, for the project page (its data is rebuilt after every step)
export function lastMoment(root) {
  const m = json(MOM(root), {}), recent = (iso) => iso && Date.now() - Date.parse(iso) < 864e5;
  if (recent(m.launch)) return { kind: 'launch' };
  if (recent(m.first)) return { kind: 'first' };
  if (recent(m.streakAt) && m.streak && m.streak.length) return { kind: 'streak', days: Math.max(...m.streak) };
  return null;
}
