// Local settings: a random install id, the licence code, and per-project choices (target library).
// Stored in ~/.config/picker/config.json (or %APPDATA%\picker on Windows). Never sent anywhere except
// the install id and licence code, to the Picker server over HTTPS.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { randomUUID, createHash } from 'node:crypto';

export const DIR = process.env.PICKER_CONFIG_DIR || (process.platform === 'win32' ? join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'picker') : join(homedir(), '.config', 'picker'));
const FILE = join(DIR, 'config.json');
let cache = null;
export function config() {
  if (cache) return cache;
  try { cache = JSON.parse(readFileSync(FILE, 'utf8')); } catch { cache = {}; }
  if (!cache.installId) { cache.installId = randomUUID(); save(); }
  cache.projects ||= {};
  return cache;
}
export function save() {
  try { mkdirSync(DIR, { recursive: true }); writeFileSync(FILE, JSON.stringify(cache, null, 2) + '\n', { mode: 0o600 }); } catch {}
}
// The licence code: Claude Desktop passes it from the extension settings; otherwise it is stored once.
export const licence = () => (process.env.PICKER_LICENSE || '').trim() || config().license || null;
export function setLicence(code) { config().license = String(code).trim(); save(); }
// Projects are keyed by a hash of their path, so the path itself is not stored in plain text.
const key = (root) => createHash('sha256').update(root).digest('hex').slice(0, 16);
export const project = (root) => config().projects[key(root)] || {};
export function setProject(root, patch) { const c = config(); c.projects[key(root)] = { ...project(root), ...patch }; save(); }
