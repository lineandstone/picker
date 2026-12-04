// Remember project style: check_icons / set_style, Free (kept on this computer) and Pro (kept in the account,
// so a second computer or teammate gets the same style). Needs picker-api/test/local-server.js on 8799 with TEST_PLAN=pro.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, cpSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const tmp = (p) => mkdtempSync(join(tmpdir(), p));
function start(proj, extra = {}) {
  const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), ...extra };
  if (!extra.PICKER_LICENSE) delete env.PICKER_LICENSE;
  const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: proj });
  let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
  const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result.structuredContent;
  return { tool, rpc, kill: () => p.kill() };
}
const project = () => { const d = tmp('proj-'); cpSync(new URL('./fixture', import.meta.url).pathname, d, { recursive: true }); return d; };
const good = `import { Search } from 'lucide-react';\nexport const A = () => <Search size={20} strokeWidth={1.5} />;\n`;
const bad = `import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';\nimport { Bell } from 'lucide-react';\nexport const B = () => (<><MagnifyingGlassIcon className="h-6 w-6" /><Bell size={24} strokeWidth={2} /></>);\n`;

for (const mode of ['free', 'pro']) {
  const proj = project(), lic = mode === 'pro' ? { PICKER_LICENSE: 'TEST-CODE-0001' } : {};
  const s = start(proj, lic); await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
  const tools = (await s.rpc('tools/list', {})).result.tools.map((t) => t.name);
  assert.ok(tools.includes('check_icons') && tools.includes('set_style'));
  const first = await s.tool('check_icons', {}); console.log(mode, 'first check:', first.summary);
  assert.match(first.summary, /break the project style/); assert.match(first.summary, /read this style from the code/);
  const set = await s.tool('set_style', { library: 'lucide', size: 20, strokeWidth: 1.5 }); console.log(mode, set.summary);
  assert.match(set.summary, mode === 'pro' ? /Picker account/ : /this computer/);
  writeFileSync(join(proj, 'src', 'Good.tsx'), good); writeFileSync(join(proj, 'src', 'Bad.tsx'), bad);
  const g = await s.tool('check_icons', { files: ['src/Good.tsx'] }); console.log(mode, 'good file:', g.summary); assert.match(g.summary, /^All 1 icons match/);
  const b = await s.tool('check_icons', { files: ['src/Bad.tsx'] }); console.log(mode, 'bad file:', b.summary);
  assert.equal(b.issues.length, 4); // Heroicons library + its size 24; Bell size 24 + stroke 2
  const st = await s.tool('picker_status', {}); assert.match(st.style, /Lucide, 20px, stroke 1.5/);
  s.kill();
  if (mode === 'pro') { // a second computer (new config) with the same licence gets the same style from the account
    const s2 = start(proj, lic); await s2.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
    const b2 = await s2.tool('check_icons', { files: ['src/Bad.tsx'] }); console.log('pro, second computer:', b2.summary);
    assert.equal(b2.issues.length, 4); assert.doesNotMatch(b2.summary, /read this style/);
    s2.kill();
  }
}
console.log('style OK');
