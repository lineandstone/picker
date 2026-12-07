// check_ui and the Claude Code hook, against a local picker-api (run picker-api/test/local-server.js 8799 first).
// What matters: one short answer per finished task, "OK" when clean, no repeats, the hook silent unless there is news.
import { spawn, spawnSync, execSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const FIX = new URL('./fixture-ui', import.meta.url).pathname, SERVER = new URL('../bin/server.js', import.meta.url).pathname;
const proj = mkdtempSync(join(tmpdir(), 'ui-')); cpSync(join(FIX, 'src'), join(proj, 'src'), { recursive: true });
const git = (c) => execSync(`git -c user.email=t@t -c user.name=t ${c}`, { cwd: proj, stdio: 'ignore' });
git('init -q'); git('add -A'); git('commit -qm init');
const env = { ...process.env, PICKER_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'cfg-')), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: mkdtempSync(join(tmpdir(), 'home-')) };
const p = spawn(process.execPath, [SERVER], { env, cwd: proj });
let buf = '', id = 0; const wait = new Map();
p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
const text = async (args = {}) => (await rpc('tools/call', { name: 'check_ui', arguments: args })).result.content[0].text;
const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-code', version: '0' } });
assert.match(init.result.instructions, /call check_ui once/);
const names = (await rpc('tools/list', {})).result.tools.map((t) => t.name);
assert.ok(names.includes('check_ui') && !names.includes('check_icons') && !names.includes('check_tokens') && !names.includes('check_style'));

// first look: one line on the whole project, then the one question
const look = await text(); console.log(look.split('\n')[0]); assert.match(look, /^First look at this project: icons from/); assert.match(look, /remember this project's style/);
assert.equal(await text(), 'OK: no UI files changed.');
writeFileSync(join(proj, 'src/Clean.tsx'), "import { Search } from 'lucide-react';\nexport const C = () => <Search size={16} />;\n");
assert.equal(await text(), 'OK');
copyFileSync(join(FIX, 'NewOrder.jsx.txt'), join(proj, 'src/NewOrder.jsx'));
const slips = await text(); console.log(slips.split('\n').length, 'lines,', slips.length, 'chars');
assert.match(slips, /^5 colours break the project palette/); assert.match(slips, /NewOrder\.jsx:7 #ef4444 \(off the project style\)/); assert.doesNotMatch(slips, /#be123c/); assert.match(slips, /Picker Pro/); // Free: what is off, not the value to write
assert.ok(slips.length < 800, 'short');
assert.equal(await text(), 'Same 5 problems as before; nothing new.');
p.kill();

// the hook: a fresh config, same project
const hookEnv = { ...env, PICKER_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'cfg-')) };
const hook = (extra = {}) => spawnSync(process.execPath, [SERVER, 'check'], { env: hookEnv, input: JSON.stringify({ hook_event_name: 'Stop', cwd: proj, ...extra }), encoding: 'utf8' });
let h = hook({ stop_hook_active: true }); assert.equal(h.status, 0); assert.equal(h.stderr, '');
h = hook(); assert.equal(h.status, 2); assert.match(h.stderr, /^Picker: 5 colours break the project palette/); assert.match(h.stderr, /remember this project's style/);
h = hook(); assert.equal(h.status, 0); assert.equal(h.stderr, '', 'silent on repeats');
git('clean -qfd'); h = hook(); assert.equal(h.status, 0, 'silent with no UI change');
const p2 = spawn(process.execPath, [SERVER], { env: hookEnv, cwd: proj }); let b2 = '';
const i2 = await new Promise((r) => { p2.stdout.on('data', (d) => { b2 += d; if (b2.includes('\n')) r(JSON.parse(b2.slice(0, b2.indexOf('\n')))); }); p2.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'claude-code', version: '0' } } }) + '\n'); });
assert.match(i2.result.instructions, /do not call check_ui unless the user asks/); p2.kill();

// the same hook in the other apps: each gets its answer in the shape that app reads
const shapes = [
  ['cursor', { hook_event_name: 'stop', workspace_roots: [proj], status: 'completed', loop_count: 0, cursor_version: '2' }, {}, (r) => r.status === 0 && /^Picker: /.test(JSON.parse(r.stdout).followup_message)],
  ['codex', { hook_event_name: 'Stop', cwd: proj, turn_id: 't1', stop_hook_active: false }, {}, (r) => r.status === 2 && /^Picker: /.test(r.stderr)],
  ['gemini', { hook_event_name: 'AfterAgent', cwd: proj, stop_hook_active: false }, {}, (r) => r.status === 2 && /^Picker: /.test(r.stderr)],
  ['devin', { hook_event_name: 'Stop' }, { DEVIN_PROJECT_DIR: proj }, (r) => r.status === 0 && JSON.parse(r.stdout).decision === 'block'],
  ['copilot', { hook_event_name: 'agentStop', cwd: proj }, {}, (r) => r.status === 0 && /^Picker: /.test(JSON.parse(r.stdout).reason)],
];
for (const [app, input, extraEnv, ok] of shapes) {
  const e = { ...env, ...extraEnv, PICKER_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'cfg-')) };
  copyFileSync(join(FIX, 'NewOrder.jsx.txt'), join(proj, 'src/NewOrder.jsx'));
  const r = spawnSync(process.execPath, [SERVER, 'check'], { env: e, input: JSON.stringify(input), encoding: 'utf8', cwd: tmpdir() });
  assert.ok(ok(r), app + ': ' + r.status + ' ' + r.stdout + r.stderr);
  const again = spawnSync(process.execPath, [SERVER, 'check'], { env: e, input: JSON.stringify({ ...input, loop_count: 1, stop_hook_active: true }), encoding: 'utf8' });
  assert.equal(again.status, 0, app + ' never loops'); assert.equal(again.stdout + again.stderr, '');
  git('clean -qfd');
}
// once a week: one line on what Picker did (places caught, icons it now recognises), then the counter starts again
{
  const cfgDir = mkdtempSync(join(tmpdir(), 'cfg-')), e = { ...env, PICKER_CONFIG_DIR: cfgDir };
  const old = new Date(Date.now() - 8 * 864e5).toISOString().slice(0, 10);
  writeFileSync(join(cfgDir, 'config.json'), JSON.stringify({ installId: '00000000-0000-4000-8000-0000000000aa', weekly: { since: old, caught: 12, sigs: [] }, week: { date: old, learned: 36 } }));
  const q = spawn(process.execPath, [SERVER], { env: e, cwd: proj }); let b = '', n = 0; const w = new Map();
  q.stdout.on('data', (d) => { b += d; let i; while ((i = b.indexOf('\n')) >= 0) { const m = JSON.parse(b.slice(0, i)); b = b.slice(i + 1); w.get(m.id)?.(m); } });
  const call = (method, params) => new Promise((r) => { const k = ++n; w.set(k, r); q.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method, params }) + '\n'); });
  await call('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
  const one = await call('tools/call', { name: 'picker_status', arguments: {} });
  assert.match(one.result.structuredContent.weekNote, /^This week Picker caught 12 places off your style and now recognises \d+ more icons\.$/);
  const two = await call('tools/call', { name: 'picker_status', arguments: {} }); assert.equal(two.result.structuredContent.weekNote, undefined, 'once a week');
  q.kill();
}
console.log('checkui OK');
