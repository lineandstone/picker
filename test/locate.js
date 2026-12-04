// Auto-detect: a fake download in a fake home's Downloads unlocks its icons; a bad LS_ICONS_DIR falls back to it.
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
const home = mkdtempSync(join(tmpdir(), 'ls-home-'));
for (const w of ['1', '1.25', '1.5']) {
  const d = join(home, 'Downloads', 'lineandstone-icons-pro-v9.9.9', 'svg', w + 'px', 'test-cat');
  mkdirSync(d, { recursive: true });
  writeFileSync(join(d, 'test-only-icon.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path stroke-width="${w}" d="M4 4h16"/></svg>`);
}
const server = new URL('../bin/server.js', import.meta.url).pathname;
const run = (env) => execFileSync(process.execPath, [server, '--check'], { env: { ...process.env, HOME: home, USERPROFILE: home, ...env }, cwd: home }).toString();
let out = run({ LS_ICONS_DIR: '' }); assert.match(out, /Full set unlocked: 1 icons from .*lineandstone-icons-pro-v9\.9\.9/); 
out = run({ LS_ICONS_DIR: join(home, 'nowhere') }); assert.match(out, /has no icons; using the download found/);
const empty = mkdtempSync(join(tmpdir(), 'ls-empty-'));
out = execFileSync(process.execPath, [server, '--check'], { env: { ...process.env, HOME: empty, USERPROFILE: empty, LS_ICONS_DIR: '' }, cwd: empty }).toString();
assert.match(out, /Free mode/);
console.log('locate OK');
