// Picker 2.0: show the saved style on sample screens (web, iPhone, Android; light and dark), as one local page.
// The page only reads the spec; it never touches the project's code.
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildSpec } from './design.js';
import { getIcon } from './catalog.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const FALL = { light: { brand: '#2f5d8a', 'on-brand': '#ffffff', 'brand-2': '#b5835a', text: '#1f2a33', 'text-muted': '#5c6670', surface: '#f4f6f8', 'surface-shade': '#ffffff', 'surface-raised': '#e9edf1', border: '#d9dfe5', success: '#3b7a48', warning: '#9c6a14', danger: '#b0443a' },
  dark: { brand: '#8fb3d9', 'on-brand': '#0f1a24', 'brand-2': '#d6a77f', text: '#e8edf2', 'text-muted': '#9aa6b2', surface: '#11161b', 'surface-shade': '#1a2027', 'surface-raised': '#232b33', border: '#2e3740', success: '#7cc28a', warning: '#e0b25c', danger: '#e58a80' } };

function vars(s, mode) {
  const own = (n) => s.colours[n] && (s.colours[n][mode] || (mode === 'dark' ? null : s.colours[n].light));
  // roles the spec does not name yet are drawn from the ones it has, so a base kit still looks like itself
  const mix = { 'text-muted': 'color-mix(in srgb, var(--text) 62%, var(--surface))', 'surface-raised': 'color-mix(in srgb, var(--text) 6%, var(--surface))', border: 'color-mix(in srgb, var(--text) 14%, var(--surface))', 'surface-shade': mode === 'dark' ? 'color-mix(in srgb, var(--text) 5%, var(--surface))' : '#ffffff' };
  const c = (n) => own(n) || (mix[n] && own('text') && own('surface') ? mix[n] : FALL[mode][n]);
  const r = s.radius.levels, t = s.type.scale, sp = s.spacing.scale;
  return [...Object.keys(FALL.light).map((n) => `--${n}:${c(n)}`), `--r-s:${r.small}px`, `--r-m:${r.medium}px`, `--r-l:${r.large}px`, `--t1:${t[0]}px`, `--t2:${t[1]}px`, `--t3:${t[2]}px`, `--t4:${t[3]}px`, `--t5:${t[4]}px`, `--g1:${sp[1]}px`, `--g2:${sp[2]}px`, `--g3:${sp[3]}px`, `--g4:${sp[4]}px`, `--sh1:${s.shadow.sm}`, `--sh2:${s.shadow.md}`, `--fh:${s.type.heading}`, `--fb:${s.type.body}`, `--fw:${s.type.heading_weight}`, `--ic:${s.icons.size}px`].join(';');
}
const icon = (n, s) => { if (s.icons.library !== 'lineandstone') return '<span class="dot"></span>'; const w = [1, 1.25, 1.5].includes(s.icons.stroke) ? s.icons.stroke : 1.5; const r = getIcon({ name: n, strokeWidth: w, format: 'svg', size: s.icons.size }); return r.svg && r.status !== 'locked' ? r.svg : '<span class="dot"></span>'; };
const btn = (s) => s.radius.map.button === 'full' ? '999px' : `var(--r-${s.radius.map.button === 'small' ? 's' : s.radius.map.button === 'large' ? 'l' : 'm'})`;
const tag = (s) => s.radius.map.tag === 'full' ? '999px' : 'var(--r-s)';

function webScreen(s) {
  return `<div class="web"><aside><b class="logo">Acme</b>${['home', 'search', 'bell', 'settings'].map((n, i) => `<a class="${i ? '' : 'on'}">${icon(n, s)}<span>${['Overview', 'Search', 'Updates', 'Settings'][i]}</span></a>`).join('')}</aside>
<main><h1>Overview</h1><p class="muted">Everything this week, in one place.</p>
<div class="cards">${[['Orders', '1,284', 'success', '+12%'], ['Pending', '37', 'warning', 'Needs a look'], ['Refunds', '4', 'danger', '2 overdue']].map(([a, b, c, d]) => `<div class="card"><span class="muted small">${a}</span><b class="big">${b}</b><span class="tag ${c}">${d}</span></div>`).join('')}</div>
<div class="card form"><h2>Invite a teammate</h2><label class="small muted">Email</label><input value="mia@acme.co"><div class="row"><button class="primary">Send invite</button><button class="ghost">Cancel</button></div></div></main></div>`;
}
function phone(s, kind) {
  const ios = kind === 'ios';
  return `<div class="phone ${kind}"><div class="bar">${ios ? '9:41' : '12:30'}</div><div class="ph"><h1>${ios ? 'Today' : 'Home'}</h1>
${['Morning run', 'Team sync', 'Pay invoice'].map((t, i) => `<div class="li">${icon(['calendar', 'mail', 'clock'][i], s)}<div><b>${t}</b><span class="muted small">${['7:00', '10:30', 'Due Friday'][i]}</span></div><span class="tag ${['success', 'warning', 'danger'][i]}">${['Done', 'Soon', 'Due'][i]}</span></div>`).join('')}
<button class="primary wide">${ios ? 'Add event' : 'New event'}</button></div><nav>${['home', 'search', 'settings'].map((n) => `<span>${icon(n, s)}</span>`).join('')}</nav></div>`;
}

export function previewStyle(a = {}) {
  const root = resolve(a.path || process.cwd());
  const s = a.spec || buildSpec(a); if (s.error) return s;
  const set = (mode) => `<section class="set" style="${vars(s, mode)}"><h3 class="mode">${mode === 'light' ? 'Light' : 'Dark'}</h3><div class="screens">${webScreen(s)}${phone(s, 'ios')}${phone(s, 'android')}</div></section>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Your style · Picker</title><style>
*{box-sizing:border-box}body{margin:0;font:14px/1.5 system-ui,sans-serif;background:#eef0f2;color:#222}header{padding:28px 32px 8px}header h1{margin:0;font-size:22px}header p{margin:4px 0 0;color:#555}
.set{background:var(--surface);color:var(--text);font-family:var(--fb);padding:24px 32px 32px;margin:16px 0}.mode{margin:0 0 16px;font:600 12px system-ui;letter-spacing:.08em;text-transform:uppercase;color:var(--text-muted)}
.screens{display:flex;gap:24px;align-items:flex-start;flex-wrap:wrap}.muted{color:var(--text-muted)}.small{font-size:var(--t1)}.big{display:block;font-family:var(--fh);font-weight:var(--fw);font-size:var(--t5);line-height:1.2;margin:4px 0 8px}
h1{font-family:var(--fh);font-weight:var(--fw);font-size:var(--t5);line-height:1.2;margin:0}h2{font-family:var(--fh);font-weight:var(--fw);font-size:var(--t4);line-height:1.25;margin:0 0 var(--g2)}svg{width:var(--ic);height:var(--ic);flex:none}.dot{display:inline-block;width:var(--ic);height:var(--ic);border-radius:50%;border:1.5px solid currentColor}
.web{display:flex;width:720px;max-width:100%;border:1px solid var(--border);border-radius:var(--r-l);overflow:hidden;background:var(--surface);box-shadow:var(--sh2)}aside{width:180px;background:var(--surface-raised);padding:var(--g3) var(--g2);display:flex;flex-direction:column;gap:var(--g1)}
.logo{font-family:var(--fh);font-weight:var(--fw);font-size:var(--t3);padding:0 var(--g1) var(--g2)}aside a{display:flex;gap:var(--g1);align-items:center;padding:var(--g1);border-radius:var(--r-m);color:var(--text-muted)}aside a.on{background:var(--surface-shade);color:var(--brand)}
main{flex:1;padding:var(--g4);display:flex;flex-direction:column;gap:var(--g3)}.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:var(--g2)}.card{background:var(--surface-shade);border:1px solid var(--border);border-radius:var(--r-l);padding:var(--g3);box-shadow:var(--sh1)}
.tag{display:inline-block;font-size:var(--t1);padding:2px var(--g1);border-radius:${tag(s)};background:color-mix(in srgb,var(--c,var(--brand-2)) 15%,transparent);color:var(--c,var(--brand-2))}.tag.success{--c:var(--success)}.tag.warning{--c:var(--warning)}.tag.danger{--c:var(--danger)}
.form{display:flex;flex-direction:column;gap:var(--g1)}input{font:inherit;color:var(--text);background:var(--surface);border:1px solid var(--border);border-radius:var(--r-m);padding:var(--g1) var(--g2)}input:focus{outline:${s.focus.width}px solid var(--brand);outline-offset:${s.focus.offset}px}.row{display:flex;gap:var(--g1);margin-top:var(--g1)}
button{font-family:var(--fb);font-weight:600;font-size:var(--t2);border-radius:${btn(s)};padding:var(--g1) var(--g3);border:1px solid transparent;cursor:pointer}.primary{background:var(--brand);color:var(--on-brand)}.ghost{background:transparent;color:var(--text);border-color:var(--border)}.wide{width:100%;margin-top:var(--g2)}
.phone{width:300px;border-radius:36px;border:8px solid #111;background:var(--surface);overflow:hidden;display:flex;flex-direction:column;min-height:540px}.phone.android{border-radius:24px}.bar{font:600 12px system-ui;padding:8px 20px}.ph{flex:1;padding:var(--g2) var(--g3);display:flex;flex-direction:column;gap:var(--g2)}
.li{display:flex;gap:var(--g2);align-items:center;background:var(--surface-shade);border-radius:var(--r-m);padding:var(--g2);border:1px solid var(--border)}.li div{flex:1;display:flex;flex-direction:column}.li b{font-size:var(--t2)}
nav{display:flex;justify-content:space-around;padding:var(--g2);border-top:1px solid var(--border);color:var(--text-muted)}nav span:first-child{color:var(--brand)}
</style></head><body><header><h1>Your style${s.kit ? ` · LINE &amp; STONE ${esc(s.kit.title)}` : ''}</h1><p>Sample screens drawn from the spec Picker saved (DESIGN.md). Your own screens change only when your AI applies it.${s.notes.length ? ' ' + esc(s.notes.join(' ')) : ''}</p></header>${set('light')}${s.dark || a.dark ? set('dark') : ''}</body></html>`;
  const dir = join(root, '.picker'); mkdirSync(dir, { recursive: true });
  const f = join(dir, 'style-preview.html'); writeFileSync(f, html);
  return { summary: 'The style is drawn on sample web, iPhone and Android screens.', page: pathToFileURL(f).href, file: f, next: 'Give the user the page link in one line. Their own screens are not changed by this.' };
}
