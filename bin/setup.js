// `npx -y @lineandstone/icons-mcp setup [path]`
// Adds the server to every AI app found on this computer and connects the user's download if there is one.
// Only touches the MCP config files of apps that are installed; keeps a .bak copy of each file it changes.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { locate, openSource, searchDirs } from '../lib/locate.js';
import { emptyish, dropServer, dropHooks } from './uninstall.js';
import { DIR } from '../lib/config.js';

const HOME = homedir(), WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const APPDATA = process.env.APPDATA || join(HOME, 'AppData', 'Roaming');
const NAME = 'lineandstone-icons', PKG_NAME = '@lineandstone/icons-mcp';
// a beta install keeps using the beta (npm tag "next"); a plain npx would fetch the older stable version
const VERSION = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
const PKG = /-/.test(VERSION) ? `${PKG_NAME}@next` : PKG_NAME;
const appSupport = (...p) => (MAC ? join(HOME, 'Library', 'Application Support', ...p) : WIN ? join(APPDATA, ...p) : join(HOME, '.config', ...p));

const WROTE = [];
const tilde = (f) => (f.startsWith(HOME) ? '~' + f.slice(HOME.length) : f);
function writeJson(file, mutate) {
  let data = {}, before = null;
  if (existsSync(file)) {
    const raw = readFileSync(file, 'utf8');
    if (raw.trim()) { try { data = JSON.parse(raw); } catch { return `skipped: ${file} is not plain JSON (comments?). Add the server by hand.`; } }
    before = JSON.stringify(data);
  }
  mutate(data);
  if (before !== null && JSON.stringify(data) === before) return 'unchanged'; // nothing to do: leave the file as it is
  if (before !== null) {
    // No .bak for a file that holds nothing but Picker (made by an earlier setup run): uninstall then removes it entirely.
    const rest = JSON.parse(before); dropServer(rest); dropHooks(rest);
    if (!(emptyish(rest) && !existsSync(file + '.bak'))) copyFileSync(file, file + '.bak');
  } else mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  WROTE.push(tilde(file));
  return 'added';
}

// --prefix <Picker's own folder>: npx must not read the project's package.json (an "overrides" entry there makes npx fail with
// EOVERRIDE before Picker starts, found 12-09). The working folder stays the project; nothing is installed into the folder
// (npx keeps its usual cache). The folder must exist, so setup makes it; uninstall removes it together with these entries.
// (--global was tried first: it only finds a global install and fails on a computer that has none.)
const PFX = ['--prefix', DIR];
try { mkdirSync(DIR, { recursive: true }); } catch {}
// The end-of-task check is off from 1.0.2 (founder 2026-12-09: Picker no longer checks or fixes code). Setup only
// removes a check an earlier version added; it never adds one.
function addHook(d, event, nested) {
  if (!d.hooks || !d.hooks[event]) return;
  const list = d.hooks[event];
  const mine = (h) => /@lineandstone\/icons-mcp(@[\w.-]+)? check/.test(String((h && h.command) || ''));
  if (nested) { for (const g of list) g.hooks = (g.hooks || []).filter((h) => !mine(h)); d.hooks[event] = list.filter((g) => g.hooks.length); }
  else d.hooks[event] = list.filter((h) => !mine(h));
  if (!d.hooks[event].length) delete d.hooks[event];
  if (!Object.keys(d.hooks).length) delete d.hooks;
}

export const CODEX_BLOCKED = [];
export async function setup(arg) {
  console.log('Picker by LINE & STONE · setup\n');
  // 1. the download
  let src = null, via = '';
  if (arg) { src = openSource(resolve(arg.replace(/^~(?=$|[\\/])/, HOME))); via = 'path'; if (!src) console.log(`No LINE & STONE icons found in ${arg}. Point to the .zip or the unzipped folder.\n`); }
  if (!src) { const L = locate('', { wide: true }); src = L.source; via = 'auto'; }
  // Downloads/Desktop are searched automatically, so newer downloads there are picked up without a fixed path.
  const auto = src && searchDirs(false).some((d) => src.path.startsWith(d + (WIN ? '\\' : '/')));
  const env = src && !auto ? { LS_ICONS_DIR: src.path } : undefined;
  console.log(src ? `✓ Full set: ${src.owned.size} icons from ${src.path}` : '· Icons: the 100 free LINE & STONE icons (a bought set in Downloads unlocks by itself).');
  console.log('');

  // 2. the apps
  const base = { command: 'npx', args: ['-y', ...PFX, PKG], ...(env ? { env } : {}) };
  const winWrap = { command: 'cmd', args: ['/c', 'npx', '-y', ...PFX, PKG], ...(env ? { env } : {}) };
  const apps = [
    { name: 'Cursor', dir: join(HOME, '.cursor'), file: join(HOME, '.cursor', 'mcp.json'), set: (d) => { (d.mcpServers ||= {})[NAME] = base; } },
    { name: 'Claude Desktop', dir: appSupport('Claude'), file: appSupport('Claude', 'claude_desktop_config.json'), set: (d) => { (d.mcpServers ||= {})[NAME] = WIN ? winWrap : base; } },
    { name: 'Windsurf', dir: join(HOME, '.codeium', 'windsurf'), file: join(HOME, '.codeium', 'windsurf', 'mcp_config.json'), set: (d) => { (d.mcpServers ||= {})[NAME] = base; } },
    { name: 'VS Code', dir: appSupport('Code', 'User'), file: appSupport('Code', 'User', 'mcp.json'), set: (d) => { (d.servers ||= {})[NAME] = { type: 'stdio', ...base }; } },
  ];
  const done = [];
  for (const a of apps) {
    if (!existsSync(a.dir)) continue;
    const r = writeJson(a.file, a.set);
    console.log(r === 'added' ? `✓ ${a.name}` : r === 'unchanged' ? `✓ ${a.name} (already set up)` : `· ${a.name}: ${r}`);
    if (r === 'added' || r === 'unchanged') done.push(a.name);
  }
  // Claude Code has its own command
  try {
    const sh = { stdio: 'ignore', shell: WIN };
    execFileSync('claude', ['--version'], sh);
    try { execFileSync('claude', ['mcp', 'remove', '-s', 'user', NAME], sh); } catch {}
    execFileSync('claude', ['mcp', 'add', '-s', 'user', NAME, ...(env ? ['-e', `LS_ICONS_DIR=${env.LS_ICONS_DIR}`] : []), '--', 'npx', '-y', ...PFX, PKG], sh);
    WROTE.push('~/.claude.json (claude mcp add)');
        const cs = join(HOME, '.claude', 'settings.json'); if (existsSync(cs)) writeJson(cs, (d) => addHook(d, 'Stop', true)); // removes an old end-of-task check
    console.log('✓ Claude Code');
    done.push('Claude Code');
  } catch {}

  // Codex: its own command for the server, and a Stop hook (Codex asks the user to trust new hooks once, in /hooks)
  try {
    const sh = { stdio: 'ignore', shell: WIN };
    const cdir = process.env.CODEX_HOME || join(HOME, '.codex'), ctoml = join(cdir, 'config.toml');
    const codexToml = () => { // the entry `codex mcp add` writes, added by hand; an existing Picker entry is left as is
      let t = existsSync(ctoml) ? readFileSync(ctoml, 'utf8') : '';
      // an older Picker block (without --prefix) is replaced, so running setup again fixes it
      if (t.includes(`[mcp_servers.${NAME}]`) && !/"--prefix"/.test(t.split(`[mcp_servers.${NAME}]`)[1].split('\n[')[0])) t = t.replace(new RegExp(`\\n?\\[mcp_servers\\.${NAME}\\]\\n(?:(?!\\[)[^\\n]*\\n?)*`), '\n');
      if (!t.includes(`[mcp_servers.${NAME}]`)) writeFileSync(ctoml, (t && !t.endsWith('\n') ? t + '\n' : t) + `\n[mcp_servers.${NAME}]\ncommand = "npx"\nargs = ["-y", "--prefix", ${JSON.stringify(DIR)}, "${PKG}"]\n${env ? `env = { LS_ICONS_DIR = ${JSON.stringify(env.LS_ICONS_DIR)} }\n` : ''}`);
      WROTE.push('~/.codex/config.toml');
    };
    try { execFileSync('codex', ['--version'], sh); } catch (e) { if (!existsSync(cdir)) throw e; try { codexToml(); } catch { CODEX_BLOCKED.push('Codex'); throw new Error('blocked'); } throw Object.assign(new Error('toml'), { toml: true }); }
    try { execFileSync('codex', ['mcp', 'remove', NAME], sh); } catch {}
    try {
      execFileSync('codex', ['mcp', 'add', NAME, ...(env ? ['--env', `LS_ICONS_DIR=${env.LS_ICONS_DIR}`] : []), '--', 'npx', '-y', ...PFX, PKG], sh);
      WROTE.push('~/.codex/config.toml (codex mcp add)');
    } catch { try { codexToml(); } catch { CODEX_BLOCKED.push('Codex'); throw new Error('blocked'); } } // e.g. run from inside Codex's own sandbox (found 12-08): write the same entry directly
    const ch = join(process.env.CODEX_HOME || join(HOME, '.codex'), 'hooks.json'); if (existsSync(ch)) writeJson(ch, (d) => addHook(d, 'Stop', true));
    console.log('✓ Codex');
    done.push('Codex');
  } catch (e) {
    try { if (e && e.toml) { const ch = join(process.env.CODEX_HOME || join(HOME, '.codex'), 'hooks.json'); if (existsSync(ch)) writeJson(ch, (d) => addHook(d, 'Stop', true)); console.log('✓ Codex'); done.push('Codex'); } }
    catch { CODEX_BLOCKED.push('Codex'); } // Codex's sandbox keeps its own settings read-only (12-08)
  }
  // Gemini CLI: server and AfterAgent hook in ~/.gemini/settings.json
  if (existsSync(join(HOME, '.gemini'))) {
    const r = writeJson(join(HOME, '.gemini', 'settings.json'), (d) => { (d.mcpServers ||= {})[NAME] = base; addHook(d, 'AfterAgent', true, { name: 'picker-check', timeout: 30000 }); });
    console.log(r === 'added' ? '✓ Gemini CLI' : r === 'unchanged' ? '✓ Gemini CLI (already set up)' : `· Gemini CLI: ${r}`);
    if (r === 'added' || r === 'unchanged') done.push('Gemini CLI');
  }
  // automatic check in apps whose server was added above
  const hooks = [
    { app: 'Cursor', dir: join(HOME, '.cursor'), file: join(HOME, '.cursor', 'hooks.json'), set: (d) => { d.version ||= 1; addHook(d, 'stop', false); } },
    { app: 'Windsurf / Devin', dir: join(HOME, '.config', 'devin'), file: join(HOME, '.config', 'devin', 'config.json'), set: (d) => addHook(d, 'Stop', true) },
    { app: 'VS Code (Copilot)', dir: existsSync(join(HOME, '.copilot')) ? join(HOME, '.copilot') : appSupport('Code', 'User'), file: join(HOME, '.copilot', 'hooks', 'picker.json'), set: (d) => addHook(d, 'agentStop', false) },
  ];
  for (const h of hooks) {
    if (!existsSync(h.file)) continue; // only clean up a check an earlier version added
    writeJson(h.file, h.set);
  }

  console.log('');
  if (WROTE.length) console.log(`Picker wrote only these files (a .bak copy of each one that was already there):\n${WROTE.map((f) => `  ${f}`).join('\n')}\n`);
  if (done.length) console.log(`Done. Restart ${done.join(', ')}. Then just work as usual: the first time your AI is about to change the look of a project without a design spec, it asks whether to set one up. You only say yes or no.`);
  else console.log('No AI app found on this computer (Cursor, Claude Code, Codex, Gemini CLI, Claude Desktop, Windsurf, VS Code).\nSee https://lineandstoneco.com/tools/mcp/ for other apps.');
  console.log(`To take Picker off again, with nothing left behind: npx -y ${PKG} uninstall`);
  console.log('Picker by LINE & STONE · https://lineandstoneco.com/picker/');
}
