// `npx -y @lineandstone/icons-mcp uninstall [project folder]`
// Takes Picker off this computer, and out of the project folder if one is given (or the current folder has .picker/):
// the server entry and the end-of-task check in every AI app, Picker's settings folder (licence code, cached rules),
// and in the project: .picker/ and the "Project style (kept by Picker)" section in CLAUDE.md, AGENTS.md and GEMINI.md.
// Nothing else in the project is touched. App files Picker created are deleted; in the others only Picker's lines go.
import { readFileSync, writeFileSync, existsSync, rmSync, unlinkSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { DIR } from '../lib/config.js';

const HOME = homedir(), WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const APPDATA = process.env.APPDATA || join(HOME, 'AppData', 'Roaming');
const NAME = 'lineandstone-icons', PKG = '@lineandstone/icons-mcp';
const appSupport = (...p) => (MAC ? join(HOME, 'Library', 'Application Support', ...p) : WIN ? join(APPDATA, ...p) : join(HOME, '.config', ...p));
const mine = (h) => /@lineandstone\/icons-mcp(@[\w.-]+)? check/.test(String((h && h.command) || ''));

// setup keeps a .bak only when the file was there before, so: no .bak = a file Picker created, removed when nothing
// else is left in it; with a .bak, the cleaned file is written and setup's (now stale) .bak goes, so nothing is left behind
export const emptyish = (d) => Object.entries(d).every(([k, v]) => (k === 'version') || (v && typeof v === 'object' && !Object.keys(v).length));
function editJson(file, mutate) {
  if (!existsSync(file)) return false;
  let d; try { d = JSON.parse(readFileSync(file, 'utf8') || '{}'); } catch { return false; }
  const before = JSON.stringify(d); mutate(d);
  if (JSON.stringify(d) === before) return false;
  const bak = file + '.bak', ours = !existsSync(bak);
  if (ours && emptyish(d)) unlinkSync(file);
  else { writeFileSync(file, JSON.stringify(d, null, 2) + '\n'); if (!ours) unlinkSync(bak); }
  return true;
}
export const dropServer = (d) => { for (const k of ['mcpServers', 'servers']) if (d[k] && d[k][NAME]) delete d[k][NAME]; };
export function dropHooks(d) {
  if (!d.hooks || typeof d.hooks !== 'object') return;
  for (const [ev, list] of Object.entries(d.hooks)) {
    if (!Array.isArray(list)) continue;
    const kept = list.map((g) => (g && Array.isArray(g.hooks) ? { ...g, hooks: g.hooks.filter((h) => !mine(h)) } : g)).filter((g) => !mine(g) && !(g && Array.isArray(g.hooks) && !g.hooks.length));
    if (kept.length) d.hooks[ev] = kept; else delete d.hooks[ev];
  }
  if (!Object.keys(d.hooks).length) delete d.hooks;
}

export function uninstallProject(root) {
  const done = [];
  for (const name of ['CLAUDE.md', 'AGENTS.md', 'GEMINI.md']) {
    const f = join(root, name); if (!existsSync(f)) continue;
    const old = readFileSync(f, 'utf8'), next = old.replace(/\n*<!-- picker:style -->[\s\S]*?<!-- \/picker:style -->\n?/g, '\n').replace(/^\n+/, '');
    if (next === old) continue;
    if (next.trim()) writeFileSync(f, next.replace(/\n{3,}/g, '\n\n')); else unlinkSync(f); // a file Picker created on its own goes away
    done.push(name);
  }
  if (existsSync(join(root, '.picker'))) { rmSync(join(root, '.picker'), { recursive: true, force: true }); done.push('.picker/'); }
  return done;
}

export function uninstallComputer() {
  const done = [], sh = { stdio: 'ignore', shell: WIN };
  const files = [
    ['Cursor', join(HOME, '.cursor', 'mcp.json'), dropServer], ['Cursor check', join(HOME, '.cursor', 'hooks.json'), dropHooks],
    ['Claude Desktop', appSupport('Claude', 'claude_desktop_config.json'), dropServer],
    ['Windsurf', join(HOME, '.codeium', 'windsurf', 'mcp_config.json'), dropServer], ['Windsurf / Devin check', join(HOME, '.config', 'devin', 'config.json'), dropHooks],
    ['VS Code', appSupport('Code', 'User', 'mcp.json'), dropServer],
    ['Claude Code check', join(HOME, '.claude', 'settings.json'), dropHooks],
    ['Codex check', join(process.env.CODEX_HOME || join(HOME, '.codex'), 'hooks.json'), dropHooks],
    ['Gemini CLI', join(HOME, '.gemini', 'settings.json'), (d) => { dropServer(d); dropHooks(d); }],
  ];
  for (const [name, f, fn] of files) if (editJson(f, fn)) done.push(name);
  const cp = join(HOME, '.copilot', 'hooks', 'picker.json'); if (existsSync(cp)) { unlinkSync(cp); done.push('VS Code (Copilot) check'); }
  try { execFileSync('claude', ['mcp', 'remove', '-s', 'user', NAME], sh); done.push('Claude Code'); } catch {}
  try { execFileSync('codex', ['mcp', 'remove', NAME], sh); done.push('Codex'); } catch {
    // codex not runnable here: take out the entry setup wrote by hand
    try { const f = join(process.env.CODEX_HOME || join(HOME, '.codex'), 'config.toml'), t = readFileSync(f, 'utf8'), out = t.replace(new RegExp(`\\n?\\[mcp_servers\\.${NAME}\\]\\n(?:(?!\\[)[^\\n]*\\n?)*`), '\n'); if (out !== t) { writeFileSync(f, out.replace(/\n{3,}/g, '\n\n')); done.push('Codex'); } } catch {}
  }
  if (existsSync(DIR)) { rmSync(DIR, { recursive: true, force: true }); done.push('Picker settings (licence code, saved rules)'); }
  return done;
}

export function uninstall(arg) {
  const root = resolve(arg || process.cwd());
  const proj = arg || existsSync(join(root, '.picker')) ? uninstallProject(root) : [];
  const comp = uninstallComputer();
  console.log('Picker by LINE & STONE · uninstall\n');
  console.log(comp.length ? `Removed from this computer: ${comp.join(', ')}.` : 'Nothing of Picker found on this computer.');
  if (proj.length) console.log(`Removed from ${root}: ${proj.join(', ')}.`);
  else console.log('No project folder cleaned. To clean one, run this again with its path (or from inside it).');
  console.log('\nRestart your AI apps. Your licence code is in your purchase email if you come back.');
}
