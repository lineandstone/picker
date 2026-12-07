// Free: fix_style shows what Pro would change (before/after page and numbers) and writes nothing.
// Needs the local engine server on 8799 (TEST_PLAN=pro; no licence code here, so the plan is Free).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const tmp = (p) => mkdtempSync(join(tmpdir(), p)), D = tmp('preview-');
const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), PICKER_PORT: '47699' };
delete env.PICKER_LICENSE;
const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: D });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (n, a) => (await rpc('tools/call', { name: n, arguments: { path: D, ...a } })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
const css = ':root{--brand:#2563eb}\n.a{border-radius:8px;padding:8px 16px}\n.b{border-radius:8px;padding:8px 16px}\n.c{border-radius:8px;padding:8px 16px}\n.d{border-radius:7px;padding:9px 16px}\n.e{border-radius:9px;padding:8px 15px}\n';
writeFileSync(join(D, 'app.css'), css);
await tool('propose_style', {}); await tool('confirm_style', {});
const r = await tool('fix_style', {});
console.log(r.summary);
assert.match(r.summary, /^Preview, nothing changed: Picker Pro would fix \d+ places? in 1 file \(places off the project style: \d+ → \d+\)/);
assert.match(r.upgrade, /Picker Pro/); assert.ok(r.buy && r.beforeAfter);
assert.equal(readFileSync(join(D, 'app.css'), 'utf8'), css, 'no file written');
const page = readFileSync(join(D, '.picker', 'report.html'), 'utf8');
assert.match(page, /"preview":true/); assert.match(page, /"applied":false/);
p.kill(); console.log('preview OK');
