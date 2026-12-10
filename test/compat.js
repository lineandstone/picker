// Compatibility with Icon Picker 0.3.x: the four existing tools must answer exactly as 0.3.x does.
// Usage: node test/compat.js [path to an icons-mcp 0.3.x checkout]  (default ../lineandstone/icons-mcp)
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const OLD = process.argv[2] || new URL('../../lineandstone/icons-mcp/bin/server.js', import.meta.url).pathname;
const NEW = new URL('../bin/server.js', import.meta.url).pathname;
// The name table is not in the package: Picker 2.0 asks the server for it (/v1/aliases) and keeps it in memory. For this
// test a stub server hands out the 0.3.x table (already public in the 0.3.x package) so both versions compare equally.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
const OLD_ALIASES = JSON.parse(readFileSync(join(dirname(resolve(OLD)), '../data/aliases.json'), 'utf8')).libraries;
const stub = createServer((req, res) => {
  if (req.url !== '/v1/aliases') return req.socket.destroy(); // everything else behaves as offline
  res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ libraries: OLD_ALIASES, products: { iconPack: { name: 'Test pack', price: '$1', terms: 'test terms', url: 'https://example.test/buy/#here' } } }));
}).listen(0); await new Promise((r) => stub.on('listening', r)); stub.unref();
const env = { ...process.env, PICKER_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'picker-')), PICKER_API: 'http://127.0.0.1:' + stub.address().port }; delete env.LS_ICONS_DIR;
function server(file) {
  const p = spawn(process.execPath, [file], { env }); let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
  const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  return { rpc, tool: async (name, args) => (await rpc('tools/call', { name, arguments: args })).result.structuredContent, kill: () => p.kill() };
}
const n = server(NEW);
const init = await n.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
assert.equal(init.result.serverInfo.name, 'lineandstone-icons'); // same server id: existing configs keep working
const names = (await n.rpc('tools/list', {})).result.tools.map((t) => t.name);
for (const t of ['search_icons', 'get_icon', 'map_icons', 'list_categories']) assert.ok(names.includes(t), t);
const CALLS = [
  ['search_icons', { query: 'pause the agent', limit: 3 }], ['search_icons', { query: 'shopping cart' }], ['search_icons', { query: 'MagnifyingGlassIcon' }],
  ['search_icons', { query: 'settings', category: 'essentials' }], ['get_icon', { name: 'home', strokeWidth: 1.5 }], ['get_icon', { name: 'agent-pause' }],
  ['get_icon', { name: 'home', format: 'react', size: 20 }], ['get_icon', { name: 'gitar electric' }], ['get_icon', { name: 'home', strokeWidth: 2 }],
  ['map_icons', { names: ['MagnifyingGlassIcon', 'X', 'Loader2', 'IconSearch', 'HiOutlineXMark', 'Squares2X2Icon', 'Twitter'] }],
  ['map_icons', { names: ['search_outlined', 'delete_outline', 'ArrowPath'], library: 'material' }], ['list_categories', {}],
];
if (existsSync(OLD)) {
  const o = server(OLD);
  await o.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
  for (const [t, a] of CALLS) {
    const [x, y] = [await o.tool(t, a), await n.tool(t, a)];
    // 2.0 changed only map_icons' guidance (ask before mixing two icon sets); the lookup results must stay the same
    const strip = (r) => { const j = JSON.parse(JSON.stringify(r).replace(/utm_campaign=(icons-mcp|picker)/g, 'utm_campaign=X')); if (t === 'map_icons') { delete j.next; delete j.ask; delete j.decision; delete j.offer; } return j; };
    assert.deepEqual(strip(y), strip(x), `${t} ${JSON.stringify(a)} differs from 0.3.x`);
  }
  o.kill(); console.log(`same answers as 0.3.x for ${CALLS.length} calls`);
} else console.log('0.3.x checkout not found; skipped side-by-side check');
const mp = await n.tool('map_icons', { names: ['MagnifyingGlassIcon', 'X', 'Loader2', 'IconSearch', 'HiOutlineXMark', 'Squares2X2Icon', 'Twitter'] });
assert.deepEqual(mp.results.map((r) => r.to), ['search', 'close', 'loader', 'search', 'close', 'grid', null]);
const st = await n.tool('picker_status', {}); assert.ok(st.version); assert.match(st.icons, /free LINE & STONE icons/);
for (const t of ['check_ui', 'fix_style', 'unify_icons', 'propose_style', 'picker_activate']) assert.ok(!names.includes(t), t + ' is gone in 2.0');
// all-or-nothing: a set that would end up mixed asks first; a set that fully switches does not
const mixed = await n.tool('map_icons', { names: ['MagnifyingGlassIcon', 'Twitter'] }), whole = await n.tool('map_icons', { names: ['MagnifyingGlassIcon', 'X'] });
assert.match(mixed.ask, /Only 1 of 2 icons/); assert.equal(mixed.decision.noMatch[0], 'Twitter'); assert.ok(!whole.ask && /replace them all/.test(whole.next));
// the paid-pack line is offered once per project, never again for the same project
const proj = mkdtempSync(join(tmpdir(), 'picker-offer-')), o1 = await n.tool('map_icons', { names: ['Loader2', 'X'], path: proj }), o2 = await n.tool('map_icons', { names: ['Loader2', 'X'], path: proj });
// name, price and link come from the server (never from this package)
assert.equal(o1.offer, 'Free LINE & STONE icons cover 1 of 2 icons here. The full Test pack ($1, test terms) covers 2: https://example.test/buy/?utm_source=mcp&utm_medium=tool&utm_campaign=picker#here'); assert.ok(o2.ask && !o2.offer);
// ask first: a project with no DESIGN.md says none (with the line to ask); declining is remembered; a DESIGN.md means saved
{ const fresh = mkdtempSync(join(tmpdir(), 'picker-fresh-')); const st = await n.tool('picker_status', { path: fresh });
  assert.equal(st.spec, 'none'); assert.match(st.ask, /no design spec yet/);
  await n.tool('start_style', { path: fresh, decline: true }); assert.equal((await n.tool('picker_status', { path: fresh })).spec, 'declined');
  writeFileSync(join(fresh, 'DESIGN.md'), '# Mine\n'); assert.equal((await n.tool('picker_status', { path: fresh })).spec, 'saved'); }
console.log('OK compat'); n.kill();
