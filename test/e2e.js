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
// Free plan: Picker finds the problems for free; fixing needs Pro (creator 2026-12-06)
const pre = await tool('unify_icons', {}); console.log('free preview:', pre.summary); assert.equal(pre.target, 'lucide'); assert.match(pre.summary, /Picker Pro/); assert.ok(!pre.changes, 'no fix details on Free');
const fix = await tool('unify_icons', { confirm: true }); console.log('free fix:', fix.summary); assert.match(fix.summary, /Picker Pro/); assert.ok(!fix.changes);
const st = await tool('picker_status', {}); assert.equal(st.plan, 'free'); assert.ok(!('remaining' in st));
console.log('e2e OK'); p.kill();
