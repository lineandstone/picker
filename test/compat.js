// Compatibility with Icon Picker 0.3.x: the four existing tools must answer exactly as 0.3.x does.
// Usage: node test/compat.js [path to an icons-mcp 0.3.x checkout]  (default ../lineandstone/icons-mcp)
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const OLD = process.argv[2] || new URL('../../lineandstone/icons-mcp/bin/server.js', import.meta.url).pathname;
const NEW = new URL('../bin/server.js', import.meta.url).pathname;
// The name table is no longer in the package: it comes from the server with the rules. For this test a stub server
// hands out the 0.3.x table (already public in the 0.3.x package) so both versions can be compared on equal terms.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { webcrypto } from 'node:crypto';
const OLD_ALIASES = JSON.parse(readFileSync(join(dirname(resolve(OLD)), '../data/aliases.json'), 'utf8')).libraries;
const stub = createServer(async (req, res) => {
  if (req.url !== '/v1/rules') return req.socket.destroy(); // everything else behaves as offline
  const key = webcrypto.getRandomValues(new Uint8Array(32)), iv = webcrypto.getRandomValues(new Uint8Array(12));
  const k = await webcrypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
  const data = await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify({ engine: 'export function create() { return {}; }', aliases: OLD_ALIASES })));
  const b = (u) => Buffer.from(u).toString('base64');
  res.writeHead(req.url === '/v1/rules' ? 200 : 503, { 'content-type': 'application/json' }); res.end(JSON.stringify(req.url === '/v1/rules' ? { v: 1, plan: 'free', key: b(key), iv: b(iv), data: b(data) } : { error: 'stub' }));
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
    const strip = (r) => JSON.parse(JSON.stringify(r).replace(/utm_campaign=(icons-mcp|picker)/g, 'utm_campaign=X'));
    assert.deepEqual(strip(y), strip(x), `${t} ${JSON.stringify(a)} differs from 0.3.x`);
  }
  o.kill(); console.log(`same answers as 0.3.x for ${CALLS.length} calls`);
} else console.log('0.3.x checkout not found; skipped side-by-side check');
const mp = await n.tool('map_icons', { names: ['MagnifyingGlassIcon', 'X', 'Loader2', 'IconSearch', 'HiOutlineXMark', 'Squares2X2Icon', 'Twitter'] });
assert.deepEqual(mp.results.map((r) => r.to), ['search', 'close', 'loader', 'search', 'close', 'grid', null]);
const st = await n.tool('picker_status', {}); assert.equal(st.plan, 'free'); assert.equal(st.server, 'offline');
console.log('OK compat'); n.kill();
