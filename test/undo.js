// Every Picker change can be taken back: fix_style, confirm_style, unify_icons. Needs the local server on 8799 (TEST_PLAN=pro).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const tmp = (p) => mkdtempSync(join(tmpdir(), p)), D = tmp('undo-');
const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), PICKER_LICENSE: 'TEST-CODE-UNDO' };
const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: D });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const tool = async (n, a) => (await rpc('tools/call', { name: n, arguments: { path: D, ...a } })).result.structuredContent;
await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
const css = ':root{--ink:#2a1f18}\n.a{color:#2a1f18;padding:16px}\n.b{color:#2a1f18}\n';
writeFileSync(join(D, 'site.css'), css); writeFileSync(join(D, 'CLAUDE.md'), '# Notes\n');
assert.match((await tool('undo', {})).summary, /Nothing to undo/);
await tool('propose_style', {}); await tool('confirm_style', {});
assert.ok(existsSync(join(D, '.picker/STYLE.md')) && readFileSync(join(D, 'CLAUDE.md'), 'utf8').includes('Project style'));
writeFileSync(join(D, 'new.css'), '.n{color:#2b1f18}\n');
await tool('fix_style', {});
assert.equal(readFileSync(join(D, 'new.css'), 'utf8'), '.n{color:#2a1f18}\n');
// 1. the fix goes back
const ask = await tool('undo', {}); assert.match(ask.summary, /^Will undo the style fix/); assert.deepEqual(ask.files, ['new.css']);
assert.equal(readFileSync(join(D, 'new.css'), 'utf8'), '.n{color:#2a1f18}\n', 'nothing happens without confirm');
assert.match((await tool('undo', { confirm: true })).summary, /^Undone: 1 file/);
assert.equal(readFileSync(join(D, 'new.css'), 'utf8'), '.n{color:#2b1f18}\n');
// 2. the project style goes back (STYLE.md and style.json removed, CLAUDE.md as it was)
assert.match((await tool('undo', {})).summary, /project style change/);
await tool('undo', { confirm: true });
assert.ok(!existsSync(join(D, '.picker/STYLE.md')) && !existsSync(join(D, '.picker/style.json')));
assert.equal(readFileSync(join(D, 'CLAUDE.md'), 'utf8'), '# Notes\n');
assert.match(readFileSync(join(D, '.picker/CHANGES.md'), 'utf8'), /Undone/);
// 3. a file changed again after the run stays unless forced
await tool('propose_style', {}); await tool('confirm_style', {});
writeFileSync(join(D, 'new.css'), '.n{color:#2b1f18}\n'); await tool('fix_style', {});
writeFileSync(join(D, 'new.css'), '.n{color:#2a1f18}\n.x{}\n');
assert.match((await tool('undo', {})).summary, /changed again since then/);
const r = await tool('undo', { confirm: true }); assert.deepEqual(r.skipped, ['new.css']);
// 4. icons: the files are kept before the assistant edits them
cpSync(new URL('./fixture', import.meta.url).pathname, join(D, 'app'), { recursive: true });
const u = await tool('unify_icons', { target: 'lucide', confirm: true });
assert.ok(u.changes && u.changes.length, 'icon changes'); {
  const f = u.changes[0].file, before = readFileSync(join(D, f), 'utf8'); writeFileSync(join(D, f), before.replace(/Icon/g, 'Changed'));
  assert.match((await tool('undo', {})).summary, /icon unify/); await tool('undo', { confirm: true });
  assert.equal(readFileSync(join(D, f), 'utf8'), before);
}
// 5. one change from the page: "Picker, undo the change in new.css line 1"
writeFileSync(join(D, 'one.css'), '.o{color:#2b1f18}\n.p{color:#2a1f18}\n'); await tool('fix_style', {});
assert.equal(readFileSync(join(D, 'one.css'), 'utf8'), '.o{color:#2a1f18}\n.p{color:#2a1f18}\n');
assert.match((await tool('undo', { file: 'one.css', line: 1 })).summary, /^Will put one.css line 1 back from #2a1f18 to #2b1f18/);
await tool('undo', { file: 'one.css', line: 1, confirm: true });
assert.equal(readFileSync(join(D, 'one.css'), 'utf8'), '.o{color:#2b1f18}\n.p{color:#2a1f18}\n');
assert.match((await tool('undo', { file: 'one.css', line: 2 })).summary, /no recorded change/);
p.kill(); console.log('undo OK');
// the timeline: one line per piece of work, numbers and types only for sync
const { read, toSync } = await import('../lib/timeline.js');
const T = read(D), types = T.map((e) => e.type);
assert.ok(types.includes('style') && types.includes('fix') && types.includes('undo') && types.includes('unify'), types.join(','));
const fx = T.find((e) => e.type === 'fix'); assert.ok(fx.places >= 1 && fx.by_kind.color >= 1 && fx.files.includes('new.css'));
const sy = JSON.stringify(toSync(T)); assert.ok(!sy.includes('new.css') && !sy.includes('#2'), 'sync has no file names or values');
assert.ok(existsSync(join(D, '.picker/timeline.html')) && readFileSync(join(D, '.picker/timeline.html'), 'utf8').includes('"type":"fix"'), 'timeline page');
assert.ok(fx.report && existsSync(join(D, '.picker', fx.report)), 'each fix opens its own report');
assert.equal(JSON.parse(readFileSync(join(D, '.picker/report.json'), 'utf8')).timeline, 'timeline.html');
console.log('timeline OK', types.join(' '));
