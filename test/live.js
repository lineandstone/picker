// The before/after page's buttons act at once through Picker's local server (lib/live.js, lib/actions.js).
// Needs the local engine server on 8799 (TEST_PLAN=pro).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const tmp = (p) => mkdtempSync(join(tmpdir(), p)), D = tmp('live-');
const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), PICKER_LICENSE: 'TEST-CODE-LIVE', PICKER_PORT: '47699' };
const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: D });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (n, a) => (await rpc('tools/call', { name: n, arguments: { path: D, ...a } })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
writeFileSync(join(D, 'site.css'), ':root{--ink:#2a1f18}\n.a{color:#2a1f18;padding:16px}\n.b{color:#2a1f18}\n');
await tool('propose_style', {}); await tool('confirm_style', { rule: false });
writeFileSync(join(D, 'new.css'), '.n{color:#2b1f18}\n.m{color:#0055ff}\n');

// 1. the check's link is Picker's own local address, and the page carries a token
const ck = await tool('check_ui', { all: true });
assert.match(ck.beforeAfter, /^http:\/\/127\.0\.0\.1:47699\/[0-9a-f]{12}\/report\.html$/, ck.beforeAfter);
const page = await (await fetch(ck.beforeAfter)).text();
const live = JSON.parse(page.match(/window\.PICKER_LIVE=(\{.*?\})<\/script>/)[1]);
assert.ok(live.token.length >= 32 && live.url === ck.beforeAfter.replace('/report.html', ''));
const post = (path, body, headers = {}) => fetch(`${live.url}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ token: live.token, ...body }) }).then(async (r) => ({ status: r.status, ...(await r.json()) }));

// 2. only this page may act: token, host and origin are checked
assert.equal((await post('decide', { token: 'x', file: 'new.css', line: 2, kind: 'color', value: '#0055ff', choice: 'keep' })).status, 403);
assert.equal((await post('decide', { file: 'new.css', line: 2, kind: 'color', value: '#0055ff', choice: 'keep' }, { origin: 'https://evil.example' })).status, 403);
assert.equal((await fetch(`${live.url}/decide`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify({ token: live.token }) })).status, 415);
assert.equal((await (await fetch(`${live.url}/../../etc/passwd`)).status), 404);

// 3. keep: written to the project style, not reported again, and can be undone
const k = await post('decide', { file: 'new.css', line: 2, kind: 'color', value: '#0055ff', choice: 'keep' });
assert.ok(k.ok && k.state === 'kept' && k.undo_id, JSON.stringify(k));
assert.match(readFileSync(join(D, '.picker/STYLE.md'), 'utf8'), /Allowed exceptions[\s\S]*new\.css \(\.m\): #0055ff/i);
const after = await tool('check_style', {});
assert.ok(!(after.issues || []).some((i) => /0055ff/i.test(i.found)), 'kept place not reported');
assert.ok(after.fromPage && /left the colour #0055ff/.test(after.fromPage[0]), 'the assistant hears about the click');
const reloaded = await (await fetch(ck.beforeAfter)).text();
assert.match(reloaded, /"new\.css:2:#0055ff":\{"state":"kept"/, 'state survives a reload');

// 4. change (Pro): to Picker's own suggestion, not to anything the page sends
const c = await post('decide', { file: 'new.css', line: 1, kind: 'color', value: '#2b1f18', choice: 'change', to: '#ff0000' });
assert.ok(c.ok && c.to === '#2a1f18', JSON.stringify(c));
assert.equal(readFileSync(join(D, 'new.css'), 'utf8'), '.n{color:#2a1f18}\n.m{color:#0055ff}\n');
assert.match(readFileSync(join(D, '.picker/CHANGES.md'), 'utf8'), /new\.css:1 #2b1f18 → #2a1f18/);
assert.equal((await post('decide', { file: 'new.css', line: 1, kind: 'color', value: '#2b1f18', choice: 'change' })).error, 'moved', 'a stale click does nothing');

// 5. undo, by the id the click returned
const u = await post('undo', { undo_id: c.undo_id, key: 'new.css:1:#2b1f18' });
assert.ok(u.ok, JSON.stringify(u));
assert.equal(readFileSync(join(D, 'new.css'), 'utf8'), '.n{color:#2b1f18}\n.m{color:#0055ff}\n');
const uk = await post('undo', { undo_id: k.undo_id, key: 'new.css:2:#0055ff' });
assert.ok(uk.ok && !/new\.css/.test(readFileSync(join(D, '.picker/STYLE.md'), 'utf8')), 'keep undone');
assert.equal((await post('undo', { undo_id: k.undo_id })).ok, false, 'twice does nothing');

// 6. fix all (Pro): a new report to show
const f = await post('fix', {});
assert.ok(f.ok && f.reload && /^http:\/\/127\.0\.0\.1:47699\//.test(f.page), JSON.stringify(f));
const res = JSON.parse(readFileSync(join(D, '.picker/report.json'), 'utf8')).result;
assert.ok(res && res.fixed === 1 && res.from === 1 && res.to === 0 && res.failed[0].reason === 'no-suggestion' && res.undo_id, JSON.stringify(res));
assert.equal(readFileSync(join(D, 'new.css'), 'utf8'), '.n{color:#2a1f18}\n.m{color:#0055ff}\n');
const tl = readFileSync(join(D, '.picker/timeline.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
assert.ok(tl.some((e) => e.tool === 'page' && e.type === 'learn') && tl.some((e) => e.tool === 'page' && e.type === 'fix') && tl.filter((e) => e.tool === 'page' && e.type === 'undo').length === 2);
assert.match(readFileSync(join(D, '.picker/.gitignore'), 'utf8'), /decisions\.json/);
// 7. several places at once (a group on the page): one request, one undo step
writeFileSync(join(D, 'more.css'), '.x{color:#2b1f18}\n.y{color:#2b1f18}\n.z{color:#0055fe}\n');
await tool('check_ui', { all: true });
const g = await post('decide', { choice: 'change', items: [{ file: 'more.css', line: 1, kind: 'color', value: '#2b1f18' }, { file: 'more.css', line: 2, kind: 'color', value: '#2b1f18' }, { file: 'more.css', line: 9, kind: 'color', value: '#2b1f18' }] });
assert.ok(g.ok && g.done.length === 2 && g.failed.length === 1 && g.failed[0].error === 'moved', JSON.stringify(g));
assert.equal(readFileSync(join(D, 'more.css'), 'utf8'), '.x{color:#2a1f18}\n.y{color:#2a1f18}\n.z{color:#0055fe}\n');
assert.ok((await post('undo', { undo_id: g.undo_id, keys: g.done.map((d) => d.key) })).ok);
assert.equal(readFileSync(join(D, 'more.css'), 'utf8'), '.x{color:#2b1f18}\n.y{color:#2b1f18}\n.z{color:#0055fe}\n', 'one undo puts the whole group back');
const gk = await post('decide', { choice: 'keep', items: [{ file: 'more.css', line: 1, kind: 'color', value: '#2b1f18' }, { file: 'more.css', line: 2, kind: 'color', value: '#2b1f18' }] });
assert.ok(gk.ok && gk.done.length === 2 && gk.undo_id);
// 8. undo one click while later clicks in the same file stay (page clicks go back place by place)
const half = await post('undo', { undo_id: gk.undo_id, key: gk.done[0].key });
assert.ok(half.ok && /more\.css \(\.y\): #2b1f18/i.test(readFileSync(join(D, '.picker/STYLE.md'), 'utf8')) && !/more\.css \(\.x\)/.test(readFileSync(join(D, '.picker/STYLE.md'), 'utf8')), 'only that place is taken back');
assert.ok((await post('undo', { undo_id: gk.undo_id })).ok && !/more\.css/.test(readFileSync(join(D, '.picker/STYLE.md'), 'utf8')), 'the rest of the group goes back');
writeFileSync(join(D, 'more.css'), '.x{color:#2b1f18}\n.y{color:#2b1f18}\n'); await tool('check_ui', { all: true });
const c1 = await post('decide', { file: 'more.css', line: 1, kind: 'color', value: '#2b1f18', choice: 'change' });
const c2 = await post('decide', { file: 'more.css', line: 2, kind: 'color', value: '#2b1f18', choice: 'change' });
assert.ok(c1.ok && c2.ok, JSON.stringify([c1, c2]));
const u1 = await post('undo', { undo_id: c1.undo_id, key: 'more.css:1:#2b1f18' });
assert.ok(u1.ok, JSON.stringify(u1));
assert.equal(readFileSync(join(D, 'more.css'), 'utf8'), '.x{color:#2b1f18}\n.y{color:#2a1f18}\n', 'only the first click goes back');
// 9. keeping one place does not keep the same value elsewhere, and Fix all leaves the kept one alone
writeFileSync(join(D, 'three.css'), '.r{color:#2b1f18}\n.s{color:#2b1f18}\n'); await tool('check_ui', { all: true });
assert.ok((await post('decide', { file: 'three.css', line: 1, kind: 'color', value: '#2b1f18', choice: 'keep' })).ok);
assert.ok((await post('fix', {})).ok);
assert.equal(readFileSync(join(D, 'three.css'), 'utf8'), '.r{color:#2b1f18}\n.s{color:#2a1f18}\n', 'Fix all keeps the Keep and fixes the rest');
// 10. Undo all on the success page: the whole fix goes back and a fresh page comes with it
const lastFix = JSON.parse(readFileSync(join(D, '.picker/report.json'), 'utf8')).result;
const ua = await post('undo', { undo_id: lastFix.undo_id });
assert.ok(ua.ok && /^http:/.test(ua.page), JSON.stringify(ua));
assert.equal(readFileSync(join(D, 'three.css'), 'utf8'), '.r{color:#2b1f18}\n.s{color:#2b1f18}\n');
p.kill(); console.log('live OK');
