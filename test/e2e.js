// End-to-end: client unify_icons against a local picker-api (run picker-api/test/local-server.js 8799 first).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const proj = mkdtempSync(join(tmpdir(), 'proj-')); cpSync(new URL('./fixture', import.meta.url).pathname, proj, { recursive: true });
const env = { ...process.env, PICKER_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'cfg-')), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: mkdtempSync(join(tmpdir(), 'home-')) };
const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: proj });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
const a = await tool('audit_icons', {}); console.log('audit:', a.summary); assert.equal(a.mixed, true);
const pre = await tool('unify_icons', {}); console.log('preview:', pre.summary, '| risk:', pre.risk); assert.equal(pre.target, 'lucide'); assert.equal(pre.remaining, 20); assert.match(pre.summary, /Free plan: uses \d+ of 20 changes/);
assert.match(pre.risk, /no version history/);
const ok = await tool('unify_icons', { confirm: true }); console.log('confirm:', ok.summary, 'remaining', ok.remaining);
const used = ok.changes.reduce((a, c) => a + Math.max(1, c.lines.length), 0); assert.ok(used > 0); assert.equal(ok.remaining, 20 - used);
console.log(ok.changes.map((c) => `${c.file}:${c.importLine} ${c.from.icon} -> ${c.to.component} from ${c.to.import}`).join('\n'));
const again = await tool('unify_icons', {}); assert.equal(again.target, 'lucide'); // remembered
const hero = await tool('unify_icons', { target: 'heroicons' }); console.log('to heroicons:', hero.summary);
// keep unifying (the test does not edit files, so the same changes come back) until the 20 free changes run out
let lim, sawWait = false;
for (let i = 0; i < 25; i++) { lim = await tool('unify_icons', { target: 'heroicons', confirm: true }); if (lim.later) sawWait = true; if (/used up/.test(lim.summary)) break; }
console.log('limit:', lim.summary, '| some icons waited for next month:', sawWait); assert.match(lim.summary, /used up/);
const st = await tool('picker_status', {}); assert.equal(st.remaining, 0);
console.log('e2e OK'); p.kill();
