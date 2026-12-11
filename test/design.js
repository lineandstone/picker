// Picker 2.0: style questions, save_style files, preview page, icon export, kit from a download. Through the MCP server.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, copyFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const SERVER = new URL('../bin/server.js', import.meta.url).pathname;
const home = mkdtempSync(join(tmpdir(), 'picker-home-'));
const KIT = process.env.PICKER_TEST_KIT; // optional: a real kit zip (lineandstone-celadon-kit-v1.0.0.zip)
if (KIT) { mkdirSync(join(home, 'Downloads'), { recursive: true }); copyFileSync(KIT, join(home, 'Downloads', KIT.split('/').pop())); }
const env = { ...process.env, HOME: home, USERPROFILE: home, PICKER_CONFIG_DIR: join(home, '.config', 'picker'), PICKER_API: 'http://127.0.0.1:9' }; delete env.LS_ICONS_DIR;
const p = spawn(process.execPath, [SERVER], { env, cwd: home }); let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });

// questions
const q = await tool('start_style', {});
assert.deepEqual(q.blocks.map((b) => b.id), ['icons', 'colours', 'spacing', 'corners', 'type', 'depth']);
assert.equal(q.kits.length, 15);

// a web project with Tailwind and its own AGENTS.md and CLAUDE.md
const web = mkdtempSync(join(tmpdir(), 'picker-web-'));
writeFileSync(join(web, 'package.json'), JSON.stringify({ devDependencies: { tailwindcss: '^4.1.0' } }));
writeFileSync(join(web, 'CLAUDE.md'), '# Project\n\nUse pnpm.\n');
const answers = { path: web, kit: 'celadon', colours: { danger: { light: '#b00020', dark: '#ff8a80' }, text: { dark: '#eef2ef' } }, corners: { style: 'pill' }, type: { scale: 'comfortable', heading_font: 'Nunito, sans-serif' }, icons: { size: 22, stroke: 1.5 } };
const s1 = await tool('save_style', answers);
assert.ok(s1.files, JSON.stringify(s1));
for (const f of ['DESIGN.md', 'design/tokens.json', 'design/tokens.dark.json', 'design/theme.css', 'design/tailwind.css']) assert.ok(existsSync(join(web, f)), f);
assert.ok(!existsSync(join(web, 'design/Theme.swift')), 'no SwiftUI file in a web project');
assert.ok(!existsSync(join(web, 'AGENTS.md')), 'AGENTS.md only made when the project has no rules file');
const md = readFileSync(join(web, 'DESIGN.md'), 'utf8');
// Google Stitch DESIGN.md format: YAML front matter first, canonical sections in order
assert.ok(md.startsWith('---\nversion: alpha\n')); assert.match(md, /\n  danger: "#b00020"\n/); assert.match(md, /\n  dark:\n[\s\S]*\n    danger: "#ff8a80"\n/); assert.match(md, /primary: "\{colors\.brand\}"/);
{ const order = ['## Overview', '## Colors', '## Typography', '## Layout', '## Elevation & Depth', '## Shapes', '## Components', "## Do's and Don'ts"].map((h) => md.indexOf(h)); assert.ok(order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])), 'sections in Stitch order'); }
assert.match(md, KIT ? /LINE & STONE Celadon\. / : /LINE & STONE Celadon \(base colours\)/); assert.match(md, /button full/);
const claude = readFileSync(join(web, 'CLAUDE.md'), 'utf8');
assert.match(claude, /Use pnpm\./); assert.equal(claude.match(/<!-- picker:style -->/g).length, 1);
const tok = JSON.parse(readFileSync(join(web, 'design/tokens.json'), 'utf8'));
assert.equal(tok.color.brand.$value.hex, KIT ? '#3f7566' : '#3f7566'); assert.deepEqual(tok.spacing.s1.$value, { value: 4, unit: 'px' });
assert.match(readFileSync(join(web, 'design/theme.css'), 'utf8'), /\.dark \{[\s\S]*--color-danger: #ff8a80;/);
assert.ok(existsSync(new URL(s1.preview).pathname), 'preview page written');
// saving again replaces Picker's own files and keeps one Design section
const s2 = await tool('save_style', { ...answers, corners: { style: 'sharp' } });
assert.ok(s2.files); assert.equal(readFileSync(join(web, 'CLAUDE.md'), 'utf8').match(/<!-- picker:style -->/g).length, 1);
assert.match(readFileSync(join(web, 'DESIGN.md'), 'utf8'), /Corner style: sharp/);
// a DESIGN.md the user wrote is not replaced without asking
const own = mkdtempSync(join(tmpdir(), 'picker-own-')); writeFileSync(join(own, 'DESIGN.md'), '# Mine\n');
const s3 = await tool('save_style', { path: own });
assert.ok(s3.ask && !s3.files); assert.equal(readFileSync(join(own, 'DESIGN.md'), 'utf8'), '# Mine\n');
assert.ok((await tool('save_style', { path: own, confirm: true })).files); assert.ok(existsSync(join(own, 'AGENTS.md')));

// an iOS project gets the SwiftUI theme; Android gets Compose
const ios = mkdtempSync(join(tmpdir(), 'picker-ios-')); mkdirSync(join(ios, 'App.xcodeproj'));
await tool('save_style', { path: ios, kit: 'persimmon', colours: { brand: { light: '#c2410c', dark: '#fb923c' } } });
const sw = readFileSync(join(ios, 'design/Theme.swift'), 'utf8');
assert.match(sw, /static let brand = Color\(light: /); assert.ok(!existsSync(join(ios, 'design/theme.css')));
const and = mkdtempSync(join(tmpdir(), 'picker-and-')); writeFileSync(join(and, 'settings.gradle.kts'), '');
await tool('save_style', { path: and, colours: { brand: '#3366ff' } }); assert.match(readFileSync(join(and, 'design/Theme.kt'), 'utf8'), /val brand = Color\(0xFF3366FF\)/);

// preview without saving
const pv = await tool('preview_style', { path: web, kit: 'aura' }); assert.ok(existsSync(pv.file)); assert.match(readFileSync(pv.file, 'utf8'), /LINE &amp; STONE Aura/);

// icon export (free icons; paid ones are skipped with a reason)
for (const [platform, check] of [['svg', (d) => { const t = readFileSync(join(d, 'home.svg'), 'utf8'); return /stroke-width="1.5"/.test(t) && !/stroke-stroke|\swidth=|\sheight=/.test(t); }], ['react', (d) => /export function LsHome/.test(readFileSync(join(d, 'LsHome.tsx'), 'utf8')) && /LsHome/.test(readFileSync(join(d, 'index.ts'), 'utf8'))],
  ['vue', (d) => existsSync(join(d, 'LsHome.vue'))], ['ios', (d) => JSON.parse(readFileSync(join(d, 'ls-home.imageset', 'Contents.json'), 'utf8')).properties['template-rendering-intent'] === 'template' && /stroke-width="1.5" stroke-linecap="round"/.test(readFileSync(join(d, 'ls-home.imageset', 'ls-home.svg'), 'utf8'))],
  ['android', (d) => /<vector[\s\S]*android:pathData="M/.test(readFileSync(join(d, 'ic_ls_home.xml'), 'utf8'))]]) {
  const r = await tool('export_icons', { path: web, names: ['home', 'search', 'agent-pause'], platform, dir: 'out-' + platform });
  assert.ok(r.written.includes('home'), platform + ' ' + JSON.stringify(r)); assert.ok(check(join(web, 'out-' + platform)), platform);
}
const ex = await tool('export_icons', { path: web, names: ['not-an-icon'], platform: 'svg' }); assert.equal(ex.written.length, 0); assert.equal(ex.skipped.length, 1);

// a kit the user downloaded: every role, light and dark
if (KIT) {
  const k = await tool('list_kits', {}); assert.match(k.kits.find((x) => x.id === 'celadon').have, /full kit/);
  const full = mkdtempSync(join(tmpdir(), 'picker-full-')); writeFileSync(join(full, 'package.json'), '{}');
  await tool('save_style', { path: full, kit: 'celadon' });
  const t = JSON.parse(readFileSync(join(full, 'design/tokens.dark.json'), 'utf8'));
  assert.ok(Object.keys(t.color).length >= 13, 'dark roles from the full kit'); assert.doesNotMatch(readFileSync(join(full, 'DESIGN.md'), 'utf8'), /base colours/);
  console.log('full kit from Downloads: OK');
}
p.kill(); console.log('design OK');
// without the server's product info the offer shows no price, only the link
{ const C = await import('../lib/catalog.js'), N = await import('../lib/names.js'); N.setAliases({ lucide: { 'loader-2': 'loader' } }); N.setProducts({});
  const o = C.mapIcons({ names: ['Loader2', 'X'], library: 'lucide' }).offer; assert.ok(o && !/\$/.test(o) && /icon pack covers/.test(o), o); }
// 同频 test fixes (12-10): contrast roles, pill corners, CJK fallback, unique names, tokens sentence
{ const D = await import('../lib/design.js');
  const s = D.buildSpec({ name: 'Tongpin', date: '2026-12-10', colours: { brand: '#203c2e', 'brand-2': { light: '#ddf58c', dark: '#ddf58c' }, text: { light: '#19271f', dark: '#eceef0' }, surface: { light: '#edf3e9', dark: '#121417' } }, corners: { medium: 999 }, type: { heading_font: 'Outfit', body_font: 'Inter' } });
  assert.equal(s.name, 'Tongpin · own style · 2026-12-10');
  assert.equal(s.radius.style, 'pill'); assert.ok(s.radius.levels.small < 100 && s.radius.levels.medium < 100, JSON.stringify(s.radius.levels));
  assert.ok(s.colours['on-brand-2'] && D.contrast(s.colours['on-brand-2'].dark, '#ddf58c') >= 4.5, 'on-brand-2 readable in dark');
  assert.ok(D.contrast(s.colours['on-brand'].light, '#203c2e') >= 4.5);
  assert.ok(/PingFang SC/.test(s.type.heading) && /^Outfit, /.test(s.type.heading));
  const md = D.designMd(s, [], { tokens: null });
  assert.ok(!/tokens\.json/.test(md), 'no tokens sentence without the file');
  assert.ok(/tag:\n(.*\n)*?\s+textColor: "\{colors.on-brand-2\}"/.test(md));
  assert.ok(/Outfit has no Chinese/.test(md));
  assert.ok(/tokens\.json/.test(D.designMd(s, [])));
  const low = D.buildSpec({ colours: { text: '#999999', surface: '#ffffff' } });
  assert.ok(low.contrast[0].text === 'text' && /text on surface 2\.8/.test(low.notes.join(' ')), JSON.stringify(low.contrast));
  assert.equal(D.buildSpec({ kit: 'celadon', date: false }).name, null);
  console.log('tongpin fixes OK'); }
// 12-11 同频 retest: every reported colour is swapped by value, derived roles never map a real colour, fonts get a fallback
{ const D = await import('../lib/design.js');
  const found = [{ hex: '#DDF58C', role: 'brand', uses: 30, looks_like: 'brand' }, { hex: '#21392B', role: 'brand-2', uses: 25, looks_like: 'accent' }, { hex: '#19271F', role: 'text', uses: 120 }, { hex: '#EDF3E9', role: 'surface', uses: 40, looks_like: 'background' }];
  const s = D.buildSpec({ name: 'T', date: false, colours: { brand: '#3995e2', 'brand-2': '#1d2545', text: '#1d2545', surface: '#ffffff' }, type: { heading_font: 'New York' }, current: { button: '#ddf58c', colours: { text: '#19271f', 'on-brand': '#19271f' }, found, font_heading: 'Inter' }, _dirs: ['/nonexistent'] });
  const ch = s.changes.join('\n');
  assert.ok(/#DDF58C → #3995E2/.test(ch) && /#21392B → #1D2545 \(brand-2: accent\)/.test(ch) && /#19271F → #1D2545 \(text\)/.test(ch) && /#EDF3E9 → #FFFFFF/.test(ch), ch);
  assert.ok(!/#19271F → #FFFFFF/.test(ch), 'a derived role never remaps a real colour');
  assert.ok(/New York on every heading and title \(read as Inter now\) \(Apple's built-in serif[\s\S]*Source Serif 4\)[\s\S]*Songti SC/.test(ch), ch);
  console.log('tongpin retest OK'); }
// the rest of the Tongpin list: derived roles, changes from now, spacing keep, shadow follows the project, compare-first handoff
{ const D = await import('../lib/design.js');
  const s = D.buildSpec({ name: 'Tongpin', date: '2026-12-10', kit: 'celadon', current: { button: '#ddf58c', colours: { surface: '#edf3e9' }, corners: { card: 16, button: 999 }, spacing_common: [20, 12], shadow: 'none', font_heading: 'Inter' }, type: { heading_font: 'Outfit' }, _dirs: ['/nonexistent'] });
  for (const r of ['text-muted', 'border', 'surface-raised', 'surface-shade', 'success', 'warning', 'danger', 'info']) assert.ok(s.colours[r]?.light && s.colours[r].derived, r);
  assert.ok(D.contrast(s.colours['text-muted'].light, s.colours.surface.light) >= 4.5);
  assert.ok(s.spacing.scale.includes(20), 'keeps 20'); assert.equal(s.shadow.sm, 'none', 'flat like the project');
  const md = D.designMd(s, []);
  assert.ok(/Changes from the app as it is now/.test(md) && /Colour #DDF58C → \S+ \(brand: primary buttons and everywhere else/i.test(md) && /Colour #EDF3E9 → /.test(md) && /Heading font → Outfit on every heading and title \(read as Inter now\)\. Headings in Chinese/.test(md), md.slice(0, 1600));
  assert.ok(/nearest one; exactly halfway, use the smaller/.test(md));
  const h = D.handoff(s, { existing: true });
  assert.ok(/DESIGN-tongpin-celadon\.md/.test(h) && /ask which one to use/.test(h) && /Saving the file is not enough; the screens must change/.test(h) && /What must look different[\s\S]*not only the element named[\s\S]*Colour #DDF58C/i.test(h) && !/tokens\.json/.test(h));
  assert.ok(/design\/tokens\.json/.test(D.handoff(s, { files: ['design/tokens.json'] })));
  console.log('tongpin rest OK'); }
// one style, three platforms: shared brand, per-platform unit, font, control height, habits
{ const P = await import('../lib/spec.js'); const D = await import('../lib/design.js');
  const s = D.buildSpec({ name: 'Harbor', date: false, kit: 'celadon', control_height: 40, type: { heading_font: 'Fraunces', body_font: 'Inter' } });
  const w = P.forPlatform(s, 'web'), i = P.forPlatform(s, 'ios'), a = P.forPlatform(s, 'android'), i2 = P.forPlatform(s, 'ios', { ch: 50 });
  assert.equal(w.controlHeight, 40); assert.equal(i.controlHeight, 44); assert.equal(a.controlHeight, 48); assert.equal(i2.controlHeight, 50);
  assert.deepEqual(i.colours, s.colours); assert.deepEqual(a.radius, s.radius); assert.deepEqual(i.spacing, s.spacing);
  assert.ok(/apple-system/.test(i.type.body) && /Roboto/.test(a.type.body) && /Fraunces/.test(i.type.heading), i.type.heading);
  const mi = P.designMd(i, ['design/Theme.swift'], { tokens: null }), ma = P.designMd(a, ['design/Theme.kt'], { tokens: null });
  assert.ok(/## Platform: iPhone \(iOS\)/.test(mi) && /1 px as 1 pt/.test(mi) && /44 pt/.test(mi) && /Using it in SwiftUI/.test(mi) && /Fraunces \(bundle/.test(mi), mi.slice(0, 3000));
  assert.ok(/1 px as 1 dp \(text sizes as sp\)/.test(ma) && /48 dp/.test(ma) && /Jetpack Compose/.test(ma));
  assert.ok(!/## Platform/.test(P.designMd(w, [])));
  assert.ok(/controlHeight: CGFloat = 44/.test(P.swift(i)) && /ControlHeight = 48\.dp/.test(P.compose(a)));
  const h = P.handoffMany([w, i, a]);
  assert.ok(/3 specs/.test(h) && /DESIGN-harbor-celadon-ios\.md/.test(h) && (h.match(/^----- DESIGN-/gm) || []).length === 3, h.slice(0, 900));
  console.log('platforms OK'); }
