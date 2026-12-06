// Picker writes for people in their language: the conversation's (lang), else the computer's, else English.
// Needs the local engine server on 8799 (TEST_PLAN=pro).
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { keys, norm, t } from '../lib/i18n.js';
// every language has every text
assert.deepEqual(keys('zh').sort(), keys('en').sort(), 'zh table complete');
assert.equal(norm('zh-CN'), 'zh'); assert.equal(norm('zh_TW.UTF-8'), 'zh'); assert.equal(norm('fr'), null);
assert.equal(t('fr', 'a.busy'), t('en', 'a.busy'), 'missing language falls back to English');
const tmp = (p) => mkdtempSync(join(tmpdir(), p));
async function run(extraEnv, lang, port) {
  const D = tmp('i18n-');
  const p = spawn(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname], { env: { ...process.env, LANG: '', LC_ALL: '', LC_MESSAGES: '', LANGUAGE: '', PICKER_CONFIG_DIR: tmp('cfg-'), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: tmp('home-'), PICKER_LICENSE: 'TEST-CODE-I18N', PICKER_PORT: port, ...extraEnv }, cwd: D });
  let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
  const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  const tool = async (n, a) => (await rpc('tools/call', { name: n, arguments: { path: D, ...(lang ? { lang } : {}), ...a } })).result.structuredContent;
  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '0' } });
  writeFileSync(join(D, 'site.css'), ':root{--ink:#2a1f18}\n.a{color:#2a1f18;padding:16px}\n.b{color:#2a1f18}\n');
  await tool('propose_style', {}); await tool('confirm_style', { rule: false });
  writeFileSync(join(D, 'new.css'), '.n{color:#2b1f18}\n.m{color:#0055ff}\n');
  const ck = await tool('check_ui', { all: true });
  const page = await (await fetch(ck.beforeAfter)).text(), live = JSON.parse(page.match(/window\.PICKER_LIVE=(\{.*?\})<\/script>/)[1]);
  const post = (path, body) => fetch(`${live.url}/${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: live.token, ...body }) }).then((r) => r.json());
  const k = await post('decide', { file: 'new.css', line: 2, kind: 'color', value: '#0055ff', choice: 'keep' });
  await tool('fix_style', {});
  const out = { D, init, live, k, style: readFileSync(join(D, '.picker/STYLE.md'), 'utf8'), changes: readFileSync(join(D, '.picker/CHANGES.md'), 'utf8'), report: JSON.parse(readFileSync(join(D, '.picker/report.json'), 'utf8')), timeline: readFileSync(join(D, '.picker/timeline.html'), 'utf8') };
  p.kill(); return out;
}
// 1. the conversation is in Chinese
const zh = await run({}, 'zh', '47701');
assert.match(zh.style, /^# 项目风格/); assert.match(zh.style, /## 特意保留的例外/);
assert.match(zh.changes, /^# Picker 改动记录/); assert.match(zh.changes, /按项目风格修复/); assert.match(zh.changes, /特意保留/);
assert.equal(zh.report.lang, 'zh'); assert.equal(zh.live.lang, 'zh'); assert.match(zh.timeline, /"lang":"zh"/);
assert.match(zh.k.summary, /已保持原样/);
assert.match(zh.init.result.instructions, /always tell the user in the language they write/);
// 2. no language from the conversation: the computer's language
const sys = await run({ LANG: 'zh_CN.UTF-8' }, null, '47702');
assert.match(sys.style, /^# 项目风格/); assert.equal(sys.report.lang, 'zh');
// 3. neither: English
const en = await run({}, null, '47703');
assert.match(en.style, /^# Project style/); assert.match(en.changes, /^# Picker changes/); assert.equal(en.report.lang, 'en'); assert.match(en.k.summary, /^Left as is/);
console.log('i18n OK');
