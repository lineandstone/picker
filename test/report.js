// The before/after page and CHANGES.md after check_style / fix_style / check_ui.
// Needs picker-api/test/local-server.js on 8799 with TEST_PLAN=pro.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const tmp = (p) => mkdtempSync(join(tmpdir(), p));
function start(proj, extra = {}) {
  const env = { ...process.env, PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), ...extra };
  const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env, cwd: proj });
  let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
  const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  const raw = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result;
  return { tool: async (n, a) => (await raw(n, a)).structuredContent, raw, rpc, kill: () => p.kill() };
}
for (const plan of ['pro', 'free']) {
  const proj = tmp('rep-');
  writeFileSync(join(proj, 'index.html'), '<section class="demo"><div class="iu-app">x</div></section><div class="card"></div>');
  writeFileSync(join(proj, 'site.css'), ':root{--ink:#2a1f18}\n.card{color:#2a1f18;padding:16px}\n.b{color:#2a1f18}\n.iu-app{background:#7c3aed}');
  const s = start(proj, plan === 'pro' ? { PICKER_LICENSE: 'TEST-CODE-0001' } : {});
  await s.rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
  await s.tool('propose_style', { path: proj }); await s.tool('confirm_style', { path: proj, rule: false });
  writeFileSync(join(proj, 'new.css'), '.n{color:#2b1f18}\n.m{color:#0055ff}');
  const ck = await s.tool('check_style', { path: proj });
  assert.match(ck.beforeAfter || '', /^http:\/\/127\.0\.0\.1:\d+\/[0-9a-f]{12}\/report\.html$/, plan + ' check link (the live page)');
  const data = JSON.parse(readFileSync(join(proj, '.picker/report.json'), 'utf8'));
  assert.equal(data.counts.review, 2);
  assert.equal(data.fix.url ? 'free' : 'pro', plan);
  if (plan === 'free') assert.ok(data.review.every((i) => !i.suggest), 'free: conclusions only');
  assert.ok(readFileSync(join(proj, '.picker/report.html'), 'utf8').includes('"tool":"check_ui"'));
  if (plan === 'pro') {
    const fx = await s.tool('fix_style', { path: proj });
    assert.ok(fx.beforeAfter && /before\/after link/.test(fx.next));
    const d2 = JSON.parse(readFileSync(join(proj, '.picker/report.json'), 'utf8'));
    const f = d2.fixed.find((c) => c.file === 'new.css');
    assert.equal(f.before, '.n{color:#2b1f18}'); assert.equal(f.after, '.n{color:#2a1f18}');
    assert.ok(d2.kept.some((k) => k.group === 'demo'));
    assert.ok(d2.review.some((i) => i.value === '#0055ff'));
    const log = readFileSync(join(proj, '.picker/CHANGES.md'), 'utf8');
    assert.match(log, /Fixed to the project style/); assert.match(log, /new\.css:1 #2b1f18 → #2a1f18/);
  } else assert.ok(!existsSync(join(proj, '.picker/CHANGES.md')), 'a check writes no CHANGES entry');
  assert.ok(['report.html', 'report.json', 'screens/'].every((l) => readFileSync(join(proj, '.picker/.gitignore'), 'utf8').split('\n').includes(l)));
  s.kill(); console.log(plan, 'report OK');
}
