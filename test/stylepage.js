// The project style page (design v0.9): served by Picker on this computer; Save writes the style with the user's
// choices (values kept, kinds kept as they are, corner style). Needs the local engine server on 8799 (TEST_PLAN=pro).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const tmp = (p) => mkdtempSync(join(tmpdir(), p)), D = tmp('stylepage-');
const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), PICKER_LICENSE: 'TEST-CODE-STYLE', PICKER_PORT: '47698' };
const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: D });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (n, a) => (await rpc('tools/call', { name: n, arguments: { path: D, ...a } })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
writeFileSync(join(D, 'app.css'), ':root{--brand:#2563eb;--text:#111827}\nbody{color:#111827;background:#fff}\n.btn{border-radius:8px;padding:8px 16px;height:40px;background:#2563eb}\n.btn-sm{border-radius:8px;height:34px}\n.btn-xs{height:34px}\n.btn-alt{border-radius:8px;height:36px}\n.input{border-radius:8px;height:40px;padding:8px 12px}\n.card{border-radius:12px;padding:16px;margin:24px;box-shadow:0 1px 3px rgba(0,0,0,.1)}\n.card2{border-radius:12px;padding:14px;gap:10px}\n.tag{border-radius:999px;padding:4px 8px}\n.modal{border-radius:12px;box-shadow:0 24px 48px rgba(0,0,0,.3)}\nh1{font-size:24px}p{font-size:14px}small{font-size:12px}.x{font-size:16px}.y{font-size:13px}\n');

// 1. propose_style opens the page through Picker's local address, in the v0.9 layout
const r = await tool('propose_style', {});
assert.match(r.preview_url, /^http:\/\/127\.0\.0\.1:47698\/[0-9a-f]{12}\/preview\.html$/, JSON.stringify(r).slice(0, 300));
const html = await (await fetch(r.preview_url)).text();
for (const s of ['Spacing', 'Corners', 'Text', 'Shadow', 'Control height', 'Icons', 'Colours', 'Fine-tune', 'Keep as is', 'places to tidy', 'Save this style', 'Show my colours', 'data-pf="ios"', 'data-pf="and"']) assert.ok(html.includes(s), 'page has ' + s);
assert.ok(/class="ch off[^"]*" data-kind="spacing" data-px="10"/.test(html), 'odd spacing 10 is a struck-out value');
assert.ok(/data-kind="height" data-px="36"/.test(html), 'control height 36 merges');
const live = JSON.parse(html.match(/window\.PICKER_LIVE=(\{.*?\})<\/script>/)[1]);
const post = (path, body) => fetch(`${live.url}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: live.token, ...body }) }).then((x) => x.json());

// 2. Save: keep 10px spacing, shadows as they are, corner style Round
const s = await post('style', { keep: [{ kind: 'spacing', px: 10 }], asis: ['shadow'], corner: 'round' });
assert.ok(s.ok && /Saved/.test(s.summary), JSON.stringify(s));
const sj = JSON.parse(readFileSync(join(D, '.picker/style.json'), 'utf8'));
assert.deepEqual(sj.asis, ['shadow']); assert.equal(sj.assets.find((a) => a.asset_type === 'radius').style, 'round');
assert.ok(sj.assets.some((a) => a.asset_type === 'allow' && a.file === '*' && a.px === 10));
const md = readFileSync(join(D, '.picker/STYLE.md'), 'utf8');
assert.match(md, /Style: Round/); assert.match(md, /Control height/); assert.match(md, /Kept as it is \(not checked\)[\s\S]*shadows/);
assert.ok(existsSync(join(D, 'CLAUDE.md')));
const ck = await tool('check_style', {});
assert.ok(!(ck.issues || []).some((i) => i.found === '10px' && i.kind === 'spacing'), 'kept 10px not reported');
assert.ok(!(ck.issues || []).some((i) => i.kind === 'shadow'), 'shadows kept as they are');
assert.ok((ck.issues || []).some((i) => i.kind === 'height' && i.found === '36px'), 'control height 36 reported');
assert.ok(ck.fromPage && /saved the project style \(corner style round\)/.test(ck.fromPage.join(' ')), 'the assistant hears about it');

// 3. Save and fix: the places are tidied
const f = await post('style', { keep: [{ kind: 'spacing', px: 10 }], asis: ['shadow'], corner: 'round', fix: true });
assert.ok(f.ok && f.state === 'fixed', JSON.stringify(f));
assert.match(readFileSync(join(D, 'app.css'), 'utf8'), /\.btn-alt\{border-radius:12px;height:34px\}/);
p.kill(); console.log('stylepage OK');
