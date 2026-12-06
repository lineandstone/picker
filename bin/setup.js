// `npx -y @lineandstone/icons-mcp setup [path]`
// Adds the server to every AI app found on this computer and connects the user's download if there is one.
// Only touches the MCP config files of apps that are installed; keeps a .bak copy of each file it changes.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { locate, openSource, searchDirs } from '../lib/locate.js';

const HOME = homedir(), WIN = process.platform === 'win32', MAC = process.platform === 'darwin';
const APPDATA = process.env.APPDATA || join(HOME, 'AppData', 'Roaming');
const NAME = 'lineandstone-icons', PKG = '@lineandstone/icons-mcp';
const appSupport = (...p) => (MAC ? join(HOME, 'Library', 'Application Support', ...p) : WIN ? join(APPDATA, ...p) : join(HOME, '.config', ...p));

function writeJson(file, mutate) {
  let data = {};
  if (existsSync(file)) {
    const raw = readFileSync(file, 'utf8');
    if (raw.trim()) { try { data = JSON.parse(raw); } catch { return `skipped: ${file} is not plain JSON (comments?). Add the server by hand.`; } }
    copyFileSync(file, file + '.bak');
  } else mkdirSync(dirname(file), { recursive: true });
  mutate(data);
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
  return 'added';
}

export async function setup(arg) {
  console.log('Picker by LINE & STONE · setup\n');
  // 1. the download
  let src = null, via = '';
  if (arg) { src = openSource(resolve(arg.replace(/^~(?=$|[\\/])/, HOME))); via = 'path'; if (!src) console.log(`No LINE & STONE icons found in ${arg}. Point to the .zip or the unzipped folder.\n`); }
  if (!src) { const L = locate('', { wide: true }); src = L.source; via = 'auto'; }
  // Downloads/Desktop are searched automatically, so newer downloads there are picked up without a fixed path.
  const auto = src && searchDirs(false).some((d) => src.path.startsWith(d + (WIN ? '\\' : '/')));
  const env = src && !auto ? { LS_ICONS_DIR: src.path } : undefined;
  console.log(src ? `✓ Full set: ${src.owned.size} icons from ${src.path}` : '· No LINE & STONE download found yet, so the 100 free icons will be used.\n  Bought the full set? Put the download (.zip or folder) in Downloads; it unlocks automatically.');
  console.log('');

  // 2. the apps
  const base = { command: 'npx', args: ['-y', PKG], ...(env ? { env } : {}) };
  const winWrap = { command: 'cmd', args: ['/c', 'npx', '-y', PKG], ...(env ? { env } : {}) };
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
    console.log(r === 'added' ? `✓ ${a.name}` : `· ${a.name}: ${r}`);
    if (r === 'added') done.push(a.name);
  }
  // Claude Code has its own command
  try {
    const sh = { stdio: 'ignore', shell: WIN };
    execFileSync('claude', ['--version'], sh);
    try { execFileSync('claude', ['mcp', 'remove', '-s', 'user', NAME], sh); } catch {}
    execFileSync('claude', ['mcp', 'add', '-s', 'user', NAME, ...(env ? ['-e', `LS_ICONS_DIR=${env.LS_ICONS_DIR}`] : []), '--', 'npx', '-y', PKG], sh);
    // Check at the end of each task with a hook: runs on this computer, outside the AI, and says nothing when all is fine
    const hook = { type: 'command', command: `npx -y ${PKG} check`, timeout: 30 };
    const r = writeJson(join(HOME, '.claude', 'settings.json'), (d) => {
      const stop = ((d.hooks ||= {}).Stop ||= []);
      for (const g of stop) g.hooks = (g.hooks || []).filter((h) => !String(h.command || '').includes(`${PKG} check`));
      d.hooks.Stop = stop.filter((g) => g.hooks.length).concat([{ hooks: [hook] }]);
    });
    console.log(r === 'added' ? '✓ Claude Code (Picker checks each finished task by itself; quiet when all is fine)' : `✓ Claude Code · automatic check not added: ${r}`);
    done.push('Claude Code');
  } catch {}

  console.log('');
  if (done.length) console.log(`Done. Restart ${done.join(', ')}, then ask your assistant for an icon, e.g. "add a pause button to each agent card".`);
  else console.log('No AI app found on this computer (Cursor, Claude Code, Claude Desktop, Windsurf, VS Code).\nSee https://lineandstoneco.com/tools/mcp/ for other apps.');
  console.log('Icons by LINE & STONE · https://lineandstoneco.com');
}
