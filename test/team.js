// picker_team against a local picker-api with TEST_PLAN=team on 8799: list, name, invite, join with the invite.
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const SERVER = new URL('../bin/server.js', import.meta.url).pathname;
const open = (code) => {
  const env = { ...process.env, PICKER_DEVICE_WAIT: '0', PICKER_CONFIG_DIR: mkdtempSync(join(tmpdir(), 'cfg-')), PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', HOME: mkdtempSync(join(tmpdir(), 'home-')) };
  const p = spawn(process.execPath, [SERVER], { env }); let buf = '', id = 0; const wait = new Map();
  p.stdout.on('data', (d) => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); wait.get(m.id)?.(m); } });
  const rpc = (method, params) => new Promise((r) => { const n = ++id; wait.set(n, r); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: n, method, params }) + '\n'); });
  const tool = async (name, args = {}) => JSON.parse((await rpc('tools/call', { name, arguments: args })).result.content[0].text);
  return { p, tool };
};
const owner = open();
let r = await owner.tool('picker_activate', { code: 'TEAM-CLIENT-TEST-1' }); assert.match(r.summary, /Activated: Team/);
await owner.tool('picker_team', { action: 'name', name: 'Owner Mac' });
r = await owner.tool('picker_team', { action: 'invite' }); const code = r.summary.match(/join\/#(pkt-[a-z0-9-]+)/)[1];
assert.match(r.next, /only if the repository is private/); assert.ok(!/TEAM-CLIENT-TEST-1/.test(JSON.stringify(r)), 'the licence code never shows');
const mate = open();
r = await mate.tool('picker_activate', { code: code.toUpperCase() }); assert.match(r.summary, /Joined the team/);
r = await owner.tool('picker_team'); assert.match(r.summary, /^Team: 2 of 6 computers \(3 seats\)/); assert.ok(r.computers.some((c) => /Owner Mac \(this computer\)/.test(c)));
const mateId = r.computers.find((c) => !/this computer/.test(c)).split(' ')[0];
r = await owner.tool('picker_team', { action: 'remove', id: mateId }); assert.match(r.ask, /Remove computer/);
r = await owner.tool('picker_team', { action: 'remove', id: mateId, confirm: true }); assert.match(r.summary, /1 of 6/);
r = await mate.tool('picker_status'); assert.match(r.summary, /removed from the plan/);
r = await owner.tool('picker_team', { action: 'end_invites', confirm: true }); assert.match(r.summary, /Ended 1 invite\b/);
// activate by confirming in the browser: no code typed into the AI
const third = open();
r = await third.tool('picker_activate'); const uc = r.summary.match(/code ([A-Z2-9]{4}-[A-Z2-9]{4})/)[1]; assert.match(r.summary, /click Confirm/);
const API = process.env.PICKER_API || 'http://127.0.0.1:8799';
const ok = await (await fetch(API + '/v1/device/approve', { method: 'POST', body: JSON.stringify({ user_code: uc, code: 'TEAM-CLIENT-TEST-3' }) })).json(); assert.equal(ok.ok, true);
await new Promise((res) => setTimeout(res, 3500)); // the background poll picks it up
r = await third.tool('picker_status'); assert.equal(r.plan, 'team'); assert.equal(r.licence, 'active');
owner.p.kill(); mate.p.kill(); third.p.kill();
console.log('team OK');
