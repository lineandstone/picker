// The before/after page with the user's own screens: a tiny site on a local server, fix_style with app.
// Needs picker-api/test/local-server.js on 8799 with TEST_PLAN=pro, and a Chrome/Chromium on this computer (else skipped).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
if (typeof WebSocket !== 'function') { console.log('screens skipped: no WebSocket in this Node'); process.exit(0); }
const tmp = (p) => mkdtempSync(join(tmpdir(), p)), D = tmp('scr-');
mkdirSync(join(D, 'pricing'));
writeFileSync(join(D, 'site.css'), ':root{--ink:#2a1f18}\nbody{margin:0;color:#2a1f18}\n.card{border-radius:24px;padding:24px;margin:32px;width:400px;color:#2a1f18}\n.b{color:#2a1f18}');
const html = '<!doctype html><link rel="stylesheet" href="/site.css"><link rel="stylesheet" href="/new.css"><div class="card">One</div><div class="card promo">Two <a class="cta">Buy</a></div>';
writeFileSync(join(D, 'index.html'), html); writeFileSync(join(D, 'pricing/index.html'), html);
const srv = createServer((q, r) => { const f = join(D, q.url.endsWith('/') ? q.url + 'index.html' : q.url); if (!existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': extname(f) === '.css' ? 'text/css' : 'text/html' }); r.end(readFileSync(f)); }).listen(0);
const port = srv.address().port;
const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), PICKER_LICENSE: 'TEST-CODE-0001' };
const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: D });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (n, a) => (await rpc('tools/call', { name: n, arguments: a })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
await tool('propose_style', { path: D }); await tool('confirm_style', { path: D, rule: false });
writeFileSync(join(D, 'new.css'), '.card.promo{border-radius:14px}\n.cta{color:#2b1f19}\n');
const r = await tool('fix_style', { path: D, app: `http://localhost:${port}`, pages: ['/', '/pricing/'] });
p.kill(); srv.close();
if (r.screens) { console.log('screens skipped: no browser on this computer'); process.exit(0); }
const d = JSON.parse(readFileSync(join(D, '.picker/report.json'), 'utf8'));
assert.equal(d.screens.length, 2);
for (const s of d.screens) { assert.ok(existsSync(join(D, '.picker', s.before)) && existsSync(join(D, '.picker', s.after))); assert.ok(s.marks.length >= 1); }
const m = d.screens[0].marks.find((x) => /promo/.test(x.label));
assert.ok(m && m.a[2] > 300 && /corners 14px → 24px/.test(m.label), 'the card is marked where it is');
console.log('screens OK', d.screens[0].marks.map((x) => x.label).join(' | '));
