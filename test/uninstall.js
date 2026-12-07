// setup, then uninstall, in a throwaway home and project: afterwards both must be exactly as before.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync, symlinkSync, cpSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
const T = mkdtempSync(join(tmpdir(), 'picker-un-')), H = join(T, 'home'), P = join(T, 'proj'), BIN = join(T, 'bin');
for (const d of ['.cursor', '.gemini', '.claude', '.config/devin', '.copilot', '.codeium/windsurf']) mkdirSync(join(H, d), { recursive: true });
writeFileSync(join(H, '.claude', 'settings.json'), JSON.stringify({ model: 'x', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'echo mine' }] }] } }, null, 2) + '\n');
writeFileSync(join(H, '.cursor', 'mcp.json'), JSON.stringify({ mcpServers: { other: { command: 'x' } } }, null, 2) + '\n');
mkdirSync(join(P, 'src'), { recursive: true }); writeFileSync(join(P, 'CLAUDE.md'), '# My notes\nkeep this\n'); writeFileSync(join(P, 'src', 'a.css'), '.a{padding:8px}\n');
mkdirSync(BIN); symlinkSync(process.execPath, join(BIN, 'node')); // no claude / codex binaries: only files are touched
const snap = (root) => { const out = {}; const walk = (d) => { for (const n of readdirSync(d)) { const f = join(d, n); if (statSync(f).isDirectory()) walk(f); else out[f.slice(root.length)] = createHash('sha1').update(readFileSync(f)).digest('hex'); } }; walk(root); return out; };
const before = { h: snap(H), p: snap(P) };
const env = { ...process.env, HOME: H, PATH: BIN, PICKER_CONFIG_DIR: join(H, '.config', 'picker'), APPDATA: join(H, 'AppData') };
const run = (...a) => execFileSync(process.execPath, [new URL('../bin/server.js', import.meta.url).pathname, ...a], { env, cwd: P, encoding: 'utf8' });
run('setup');
// what Picker writes into a project when the style is confirmed
mkdirSync(join(P, '.picker')); writeFileSync(join(P, '.picker', 'STYLE.md'), 'x'); mkdirSync(join(H, '.config', 'picker'), { recursive: true }); writeFileSync(join(H, '.config', 'picker', 'config.json'), '{}');
writeFileSync(join(P, 'CLAUDE.md'), readFileSync(join(P, 'CLAUDE.md'), 'utf8') + '\n<!-- picker:style -->\n## Project style (kept by Picker)\n- x\n<!-- /picker:style -->\n');
writeFileSync(join(P, 'AGENTS.md'), '<!-- picker:style -->\n## Project style (kept by Picker)\n<!-- /picker:style -->\n');
assert.notDeepEqual(snap(H), before.h);
const out = run('uninstall', P);
assert.deepEqual(snap(H), before.h, 'home is exactly as before');
assert.deepEqual(snap(P), before.p, 'project is exactly as before');
console.log('uninstall OK ·', out.split('\n').find((l) => l.startsWith('Removed from this')));
