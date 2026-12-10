#!/usr/bin/env node
// Picker by LINE & STONE 2.0 — MCP server (stdio, no dependencies).
// Helps the user set down one style spec for their project (DESIGN.md, DTCG tokens, theme files, rules for their AI)
// and hands over LINE & STONE icons and style kits in the form each platform uses. The user's own AI reads and edits
// the code. Everything runs on this computer; Picker reads no project code and uploads nothing.
import '../lib/proxy.js';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { search, getIcon, mapIcons, listCategories, unlockInfo, INDEX, freeCount } from '../lib/catalog.js';
import { questions, saveStyle, listKits } from '../lib/design.js';
import { previewStyle } from '../lib/stylepreview.js';
import { exportIcons } from '../lib/export.js';
import { post } from '../lib/api.js';
import { setAliases, setProducts, ALIASES } from '../lib/names.js';
import { project, setProject } from '../lib/config.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8'));
const V = PKG.version;
const PATH = { type: 'string', description: 'Project folder. Default: the current working directory' };
const ANSWERS = {
  kit: { type: 'string', description: 'Optional LINE & STONE style kit id from list_kits (e.g. celadon). The free base gives 4 main colours; a kit the user downloaded gives every role, light and dark.' },
  name: { type: 'string', description: 'Optional product name for the spec title' },
  icons: { type: 'object', description: '{ library, size, stroke }. library: lineandstone, lucide, heroicons, tabler, phosphor, feather, material, sf-symbols or material-symbols' },
  colours: { type: 'object', description: 'Colour roles: { brand: { light: "#…", dark: "#…", use: "…" }, text: "#…", … }. Roles: brand, on-brand, brand-2, text, text-muted, surface, surface-shade, surface-raised, border, success, warning, danger, info (others allowed). The user\'s values win over the kit.' },
  dark: { type: 'boolean', description: 'The app has a dark mode. Default true when dark values are given' },
  spacing: { type: 'object', description: '{ grid: 4 | 8 } or { scale: [..px] }' },
  corners: { type: 'object', description: '{ style: sharp | soft | round | pill, medium?: px }' },
  type: { type: 'object', description: '{ scale: compact | comfortable | [6 px sizes], heading_font, body_font, heading_weight }' },
  shadow: { type: 'string', enum: ['flat', 'soft', 'raised'] },
  path: PATH,
};
const TOOLS = [
  { name: 'start_style', description: 'Call this first when the user wants to set up, define, write down or change their project\'s design spec or style (DESIGN.md, design tokens, theme), or to try a LINE & STONE style kit. Returns the questions with defaults and the kits; you read the project first and fill in what it already has, then ask the user only what is still open.',
    inputSchema: { type: 'object', properties: { kit: ANSWERS.kit, path: PATH, decline: { type: 'boolean', description: 'The user said no to setting up a spec: remember it for this project and do not ask again' } } } },
  { name: 'save_style', description: 'Write the agreed spec into the project: DESIGN.md, design/tokens.json (DTCG), theme files for the platforms the project has (CSS variables, Tailwind v4, SwiftUI, Jetpack Compose) and a short Design section in AGENTS.md / CLAUDE.md. Only after the user agreed to the answers.',
    inputSchema: { type: 'object', properties: { ...ANSWERS, platforms: { type: 'array', items: { type: 'string', enum: ['web', 'ios', 'android'] }, description: 'Default: found from the project files' }, tailwind: { type: 'boolean', description: 'Also write the Tailwind v4 theme (default: when the project uses Tailwind)' }, confirm: { type: 'boolean', description: 'Replace files Picker did not write (only after the user said yes)' } } } },
  { name: 'preview_style', description: 'Draw a style (the answers, or a kit) on sample web, iPhone and Android screens, light and dark, as a local page. Use it before save_style to let the user see a kit or their choices, or after to show the result. Does not change the project.',
    inputSchema: { type: 'object', properties: { ...ANSWERS } } },
  { name: 'list_kits', description: 'List the LINE & STONE style kits (colours, corners, type and icons that belong together): mood, best for, and whether this computer has the full kit download or the free base colours.', inputSchema: { type: 'object', properties: {} } },
  { name: 'export_icons', description: 'Write LINE & STONE icons into the project in the form its platform uses: SVG files, React or Vue components, an iOS asset catalog, or Android vector drawables. Then you replace the icons in the code.',
    inputSchema: { type: 'object', properties: { names: { type: 'array', items: { type: 'string' }, description: 'LINE & STONE icon names (from search_icons or map_icons)' }, platform: { type: 'string', enum: ['svg', 'react', 'vue', 'ios', 'android'] }, dir: { type: 'string', description: 'Folder inside the project. Default per platform' }, strokeWidth: { type: 'number', enum: [1, 1.25, 1.5] }, size: { type: 'number', description: 'Default size for components, px/dp' }, path: PATH }, required: ['names', 'platform'] } },
  { name: 'search_icons', description: 'Search LINE & STONE line icons by meaning (e.g. "pause the agent", "checkout basket", "low battery"). Returns names, titles, categories and whether each icon is free, licensed or locked. Always search before inserting an icon; never draw your own SVG.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What the icon is for, in plain words' }, category: { type: 'string', description: 'Optional category id or name, e.g. ai-and-agents' }, limit: { type: 'number', description: '1–50, default 10' } }, required: ['query'] } },
  { name: 'get_icon', description: 'Get one LINE & STONE icon ready to paste: inline SVG, or a React / Vue component usage if a LINE & STONE icon package is installed. Locked icons return a preview and buy link instead; do not substitute a hand-drawn icon.',
    inputSchema: { type: 'object', properties: { name: { type: 'string', description: 'Icon name from search_icons, e.g. agent-pause' }, strokeWidth: { type: 'number', enum: [1, 1.25, 1.5], description: 'Default 1. Keep one weight per screen.' }, format: { type: 'string', enum: ['svg', 'react', 'vue'], description: 'Default: component if @lineandstone/icons-react or -vue is in package.json, else svg' }, size: { type: 'number', description: 'Pixel size, default 24' } }, required: ['name'] } },
  { name: 'map_icons', description: 'Map icon names from another library (Lucide, Heroicons, Tabler, Phosphor, Feather, Material, react-icons) to LINE & STONE in one call. Works offline. Use it as a lookup table when moving a project to LINE & STONE icons; the user\'s AI makes the code changes.',
    inputSchema: { type: 'object', properties: { names: { type: 'array', items: { type: 'string' }, description: 'Icon names as written in the code' }, library: { type: 'string', description: 'Optional: lucide, heroicons, tabler, phosphor, feather or material' }, path: PATH }, required: ['names'] } },
  { name: 'list_categories', description: 'List the LINE & STONE icon categories with counts, how many icons are usable right now, and whether (and from where) the full set is unlocked.', inputSchema: { type: 'object', properties: {} } },
  { name: 'picker_status', description: 'Call before your first UI change in a project: says whether the project has a design spec (saved, none, or declined by the user), and gives the one line to ask when there is none. Also shows the Picker version and which LINE & STONE assets this computer has.', inputSchema: { type: 'object', properties: { path: PATH } } },
];
// Does this project have a spec? saved = DESIGN.md (any, the user's own counts too), declined = the user said no here.
const specState = (root) => (existsSync(join(root, 'DESIGN.md')) ? 'saved' : project(root).specDeclined ? 'declined' : 'none');
const instructions = () => [
  'Picker by LINE & STONE helps the user set down one design spec for the project, from the icons, colours and sizes the project already uses. LINE & STONE icons and style kits are optional: offer them only when the user wants new icons or colours. Picker does not read or change code; you do, with the user\'s agreement. Keep replies short: one line, one question at most.',
  'Ask first: before you write or change any UI in a project (pages, screens, components, styles), check once per conversation whether it has a design spec: call picker_status with the project path. If it says spec "none", ask the user this one line before you start, in their language: "This project has no design spec yet. Want me to set one up first? It takes about a minute." On yes, run the spec flow below, then carry on with their task. On no, call start_style with decline: true and carry on; never ask again in that project. If the spec is "saved" or "declined", do not ask.',
  'Spec: when the user wants to set up or change the project\'s style, call start_style, read the project for what it already has (its own icon set and colours are the defaults), ask only the open questions, then save_style. Offer preview_style once.',
  'Icons: to add or switch icons, use search_icons or map_icons, then export_icons for the platform (or get_icon for one). Use only icons these tools return; never draw SVG icons. Free LINE & STONE icons need the credit line "Icons by LINE & STONE - lineandstoneco.com" in the README or credits.',
  'Kits: list_kits shows them; a kit the user bought is read from their download in Downloads.',
  'Always answer the user in the language they write to you in.',
].join(' ');

// the icon name table (other libraries -> LINE & STONE), fetched once and kept in memory only
let ALIAS_TRY = 0;
async function aliases() {
  if (Object.keys(ALIASES).length) return true;
  if (Date.now() - ALIAS_TRY < 60e3) return false; ALIAS_TRY = Date.now();
  const r = await post('/v1/aliases', {}, V); if (r.libraries) setAliases(r.libraries); if (r.products) setProducts(r.products);
  return !!r.libraries;
}
const DOWNLOADS = 'https://lineandstoneco.com/updates/';
async function call(name, a = {}) {
  switch (name) {
    case 'search_icons': await aliases(); return search(a);
    case 'get_icon': return getIcon(a);
    case 'map_icons': if (!(await aliases())) return { error: 'offline', summary: 'Picker could not reach its server to look up icon names. Search by meaning instead (search_icons).', fix: 'If the AI tool runs in a sandbox with limited internet, allow picker-api.lineandstoneco.com.' }; { const r = mapIcons(a); if (r.offer) { const root = resolve(a.path || process.cwd()); if (project(root).iconOffer) delete r.offer; else setProject(root, { iconOffer: new Date().toISOString().slice(0, 10) }); } return r; }
    case 'list_categories': return listCategories();
    case 'start_style': { const root = resolve(a.path || process.cwd()); if (a.decline) { setProject(root, { specDeclined: new Date().toISOString().slice(0, 10) }); return { summary: 'OK: Picker will not offer a design spec in this project again. The user can still ask for one any time.' }; } if (project(root).specDeclined) setProject(root, { specDeclined: null }); return questions(a); }
    case 'save_style': { const r = saveStyle(a); if (r.spec) { const p = previewStyle({ spec: r.spec, path: a.path }); r.preview = p.page; delete r.spec; } return r; }
    case 'preview_style': return previewStyle(a);
    case 'list_kits': return { kits: listKits(), note: 'Free: the 4 main colours of each kit. The full kit (every colour role light and dark, corners, type, icon size) and the full icon set come with a LINE & STONE purchase; put the download in Downloads and Picker finds it.', downloads: DOWNLOADS };
    case 'export_icons': return exportIcons(a);
    case 'picker_status': { const u = unlockInfo(), kits = listKits().filter((k) => /full/.test(k.have)).map((k) => k.title); const root = resolve(a.path || process.cwd()), spec = specState(root); return { version: V, spec, ...(spec === 'none' ? { ask: 'This project has no design spec yet. Want me to set one up first? It takes about a minute.' } : {}), icons: u.unlocked ? `Full LINE & STONE set (${u.icons} icons) from ${u.from}` : `${freeCount} free LINE & STONE icons`, kits: kits.length ? kits : 'base colours only (free)', downloads: DOWNLOADS }; }
  }
  throw Object.assign(new Error('Unknown tool: ' + name), { code: -32602 });
}

const SUPPORTED = ['2025-06-18', '2025-03-26', '2024-11-05'];
async function handle(msg) {
  const { id, method, params = {} } = msg;
  if (id === undefined || id === null) return null;
  try {
    if (method === 'initialize') {
      const v = SUPPORTED.includes(params.protocolVersion) ? params.protocolVersion : SUPPORTED[0];
      return { jsonrpc: '2.0', id, result: { protocolVersion: v, capabilities: { tools: { listChanged: false } }, serverInfo: { name: 'lineandstone-icons', title: 'Picker by LINE & STONE', version: V }, instructions: instructions() } };
    }
    if (method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    if (method === 'tools/call') {
      const r = await call(params.name, params.arguments || {});
      return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(r) }], structuredContent: r, isError: !!r.error } };
    }
    return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found: ' + method } };
  } catch (e) { return { jsonrpc: '2.0', id, error: { code: e.code || -32603, message: e.message } }; }
}
if (process.argv.includes('--version')) { console.log(V); process.exit(0); }
if (process.argv[2] === 'uninstall') { const { uninstall } = await import('./uninstall.js'); uninstall(process.argv[3]); process.exit(0); }
if (process.argv[2] === 'setup') { const { setup } = await import('./setup.js'); await setup(process.argv[3]); process.exit(0); }
// Older thank-you pages and purchase emails say `npx -y @lineandstone/icons-mcp activate <code>`. Picker is free now and
// needs no code: set it up, and point to the downloads. The code is never printed back.
if (process.argv[2] === 'activate') {
  const log = console.log, said = []; console.log = (...x) => said.push(x.join(' '));
  try { const m = await import('./setup.js'); await m.setup(); } catch (e) { said.push(String(e && e.message || e)); } finally { console.log = log; }
  const apps = [...new Set(said.join('\n').match(/\b(Claude Code|Claude Desktop|Cursor|Windsurf|Codex|Gemini CLI|VS Code|Zed|Cline|Devin)\b/g) || [])];
  log(apps.length ? `Picker is installed in ${apps.join(', ')}.` : 'Picker is installed.');
  log(`Picker is free and needs no activation. Your LINE & STONE icons and style kits download from ${DOWNLOADS} with your licence key; put the download in Downloads and Picker finds it.`);
  log('Next: restart your AI app and work as usual. The first time your AI is about to change the look of a project without a design spec, it asks whether to set one up.');
  process.exit(0);
}
// 1.0.x added an end-of-task hook that runs `… check`. 2.0 does not check code: say nothing. Running setup removes the hook.
if (process.argv[2] === 'check') process.exit(0);
if (process.argv.includes('--check')) {
  const u = unlockInfo();
  console.log(`Picker by LINE & STONE ${V} · data ${INDEX.version} · ${INDEX.icons.length} icons · free ${freeCount}`);
  console.log(u.unlocked ? `Full set unlocked: ${u.icons} icons from ${u.from}` : `Free mode. Looked in: ${u.lookedIn.join(', ')}`);
  if (u.warning || u.problem) console.log(u.warning || u.problem);
  process.exit(0);
}
let buf = ''; const pending = [];
process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk) => {
  buf += chunk; let nl;
  while ((nl = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
    if (!line) continue;
    let msg; try { msg = JSON.parse(line); } catch { process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }) + '\n'); continue; }
    const p = (Array.isArray(msg) ? Promise.all(msg.map(handle)).then((o) => o.filter(Boolean)) : handle(msg))
      .then((out) => { if (out && (!Array.isArray(out) || out.length)) process.stdout.write(JSON.stringify(out) + '\n'); });
    pending.push(p);
  }
});
process.stdin.on('end', () => Promise.all(pending).then(() => process.exit(0)));
