// The judging rules (colours, tokens, project style, icon name table) are NOT in this package. Picker downloads them
// from its server when first needed and decrypts them in memory. Only this computer runs them: project code and colour
// values are never sent. The last copy is kept on this computer encrypted (never as plain text), so checking goes on
// when the server cannot be reached; only updates pause. Pro and Team keep working offline for 7 days after the
// licence was last confirmed (GRACE_DAYS), then fixing waits until Picker is back online. Checking never stops.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { webcrypto, createHash, randomBytes } from 'node:crypto';
import { hostname, userInfo } from 'node:os';
import { API } from './api.js';
import { config, licence, save, project, setProject, DIR } from './config.js';
import { scanProject } from './scan.js';
import { inferStyle, describe } from './style.js';
import { setAliases } from './names.js';
import { track } from './undo.js';
import { langOf } from './i18n.js';
// the engine writes through this, so every file it changes can be put back (lib/undo.js)
const tracked = { ...fs, writeFileSync: (f, ...a) => { track(String(f)); return fs.writeFileSync(f, ...a); }, appendFileSync: (f, ...a) => { track(String(f)); return fs.appendFileSync(f, ...a); }, unlinkSync: (f) => { track(String(f)); return fs.unlinkSync(f); }, renameSync: (a, b) => { track(String(a)); track(String(b)); return fs.renameSync(a, b); } };

const GRACE_DAYS = 7, FRESH_MS = 6 * 3600e3, REFRESH_MS = 3600e3, RETRY_MS = 10 * 60e3, CACHE = path.join(DIR, 'rules.bin');
// the cache key is made on this computer (a random secret in the config plus the user and machine), so the file
// is unreadable when copied elsewhere and is never plain text. It is not a vault: the code runs on this computer.
async function cacheKey() {
  const c = config(); if (!c.cacheSecret) { c.cacheSecret = randomBytes(24).toString('base64'); save(); }
  let who = ''; try { who = userInfo().username; } catch {}
  const raw = createHash('sha256').update(c.cacheSecret + '|' + c.installId + '|' + hostname() + '|' + who).digest();
  return webcrypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function writeCache(plain, plan) {
  try {
    const iv = randomBytes(12), data = Buffer.from(await webcrypto.subtle.encrypt({ name: 'AES-GCM', iv }, await cacheKey(), new TextEncoder().encode(JSON.stringify(plain))));
    fs.mkdirSync(DIR, { recursive: true });
    fs.writeFileSync(CACHE + '.tmp', JSON.stringify({ v: 1, at: Date.now(), plan, iv: iv.toString('base64'), data: data.toString('base64') }), { mode: 0o600 });
    fs.renameSync(CACHE + '.tmp', CACHE);
  } catch {}
}
async function readCache() {
  try {
    const c = JSON.parse(fs.readFileSync(CACHE, 'utf8'));
    const plain = await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(c.iv) }, await cacheKey(), fromB64(c.data));
    return { at: c.at, plan: c.plan, plain: JSON.parse(new TextDecoder().decode(plain)) };
  } catch { return null; } // missing, damaged, or copied from another computer
}
// plan the engine sees: Pro/Team only while the licence was confirmed in the last GRACE_DAYS
export function planNow() {
  const c = config(), p = c.plan || 'free';
  if (p === 'free') return p;
  const ok = Date.parse(c.planChecked || '') || 0;
  return Date.now() - ok <= GRACE_DAYS * 864e5 ? p : 'free';
}
export const offlineState = { since: null, lastTry: 0 };
let loading = null, loadedFree = false; // the server sends a Free build to Free installs: after an upgrade, fetch the full one
const fromB64 = (s) => Uint8Array.from(Buffer.from(s, 'base64'));
async function fetchRules(version, wait = 8000) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), wait);
  try {
    const r = await fetch(API + '/v1/rules', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-picker-install': config().installId, ...(process.env.PICKER_INTERNAL === '1' ? { 'x-picker-internal': '1' } : {}), 'x-picker-version': version || '', ...(licence() ? { authorization: 'Bearer ' + licence() } : {}) }, body: '{}' });
    if (!r.ok) { const e = new Error('server ' + r.status); if (r.status === 429) e.rate = true; throw e; } // 429: daily download limit, not a network problem
    const b = await r.json();
    const k = await webcrypto.subtle.importKey('raw', fromB64(b.key), 'AES-GCM', false, ['decrypt']);
    const plain = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(b.iv) }, k, fromB64(b.data))));
    if (b.week && b.week.date) { config().week = b.week; save(); } // how many more icons Picker recognises this week (results only)
    if (b.plan) { config().planChecked = new Date().toISOString(); const was = config().plan; if ((was === 'pro' || was === 'team') && b.plan === 'free') config().planEnded = { from: was, at: new Date().toISOString().slice(0, 10) }; else if (b.plan !== 'free') delete config().planEnded; config().plan = b.plan; save(); }
    loadedFree = (b.plan || 'free') === 'free';
    offlineState.since = null;
    await writeCache(plain, b.plan || 'free');
    return plain;
  } finally { clearTimeout(t); }
}
// The rules to run: a recent cached copy at once (refreshed in the background), else the server, else any cached copy.
// Throws { offline } only when there was never a copy on this computer.
async function getRules(version) {
  const c = await readCache(), wantFree = planNow() === 'free' && (config().plan || 'free') === 'free';
  const fits = c && (c.plan === 'free') === wantFree; // a Free build after an upgrade must be replaced
  // a fresh copy is used as is; a background refresh only once it is over an hour old. Each end-of-task check is its own
  // process, so refreshing on every run downloaded the rules once per task and could hit the daily limit (12-07)
  if (fits && Date.now() - c.at < FRESH_MS) { loadedFree = c.plan === 'free'; if (Date.now() - c.at > REFRESH_MS) fetchRules(version).catch(() => {}); return c.plain; }
  if (c && Date.now() - offlineState.lastTry < RETRY_MS && offlineState.since) { loadedFree = c.plan === 'free'; return c.plain; }
  try { return await fetchRules(version, c ? 3000 : 8000); } catch (e) { // with a copy here, do not keep the AI waiting
    offlineState.lastTry = Date.now(); offlineState.since ||= new Date().toISOString();
    if (c) { loadedFree = c.plan === 'free'; return c.plain; }
    throw e;
  }
}
// -> the engine API, or throws { offline } when the rules cannot be loaded
export function engine(version) {
  if (loading && loadedFree && (config().plan || 'free') !== 'free') loading = null;
  loading ||= getRules(version).then(async ({ engine: code, aliases, kits }) => {
    setAliases(aliases);
    const mod = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
    return mod.create({ fs: tracked, path, config: { project, setProject }, scanProject, inferStyle, describeIcons: describe, kits: kits || [], lang: (root) => langOf(root), plan: planNow });
  }).catch((e) => { loading = null; throw e; });
  return loading;
}
// a server that answered "too many downloads today" is reachable: never tell the user to change network settings
export const RATE_FIX = 'Picker downloaded its rules too many times from this computer today (usually from deleting its saved copy). Checking resumes automatically tomorrow; nothing needs to change.';
export const offlineFor = (e, base) => (e && e.rate ? { ...base, error: 'rate', summary: base.summary.replace('could not reach its server', 'has reached its daily rules download limit'), fix: RATE_FIX } : base);
export const OFFLINE = { error: 'offline', summary: 'Picker could not reach its server, so colours, spacing and the project style were not checked. Nothing was changed.', fix: 'If the AI tool runs in a sandbox with limited internet (a cloud coding session), allow picker-api.lineandstoneco.com in its network settings.' };
