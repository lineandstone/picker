// The judging rules (colours, tokens, project style, icon name table) are NOT in this package. Picker downloads them
// from its server when first needed, decrypts them in memory and never writes them to disk. Only this computer
// runs them: project code and colour values are never sent. If the server cannot be reached, these features say so.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { webcrypto } from 'node:crypto';
import { API } from './api.js';
import { config, licence, save, project, setProject } from './config.js';
import { scanProject } from './scan.js';
import { inferStyle, describe } from './style.js';
import { setAliases } from './names.js';
import { track } from './undo.js';
import { langOf } from './i18n.js';
// the engine writes through this, so every file it changes can be put back (lib/undo.js)
const tracked = { ...fs, writeFileSync: (f, ...a) => { track(String(f)); return fs.writeFileSync(f, ...a); }, appendFileSync: (f, ...a) => { track(String(f)); return fs.appendFileSync(f, ...a); }, unlinkSync: (f) => { track(String(f)); return fs.unlinkSync(f); }, renameSync: (a, b) => { track(String(a)); track(String(b)); return fs.renameSync(a, b); } };

let loading = null, loadedFree = false; // the server sends a Free build to Free installs: after an upgrade, fetch the full one
const fromB64 = (s) => Uint8Array.from(Buffer.from(s, 'base64'));
async function fetchRules(version) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 15000);
  try {
    const r = await fetch(API + '/v1/rules', { method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-picker-install': config().installId, 'x-picker-version': version || '', ...(licence() ? { authorization: 'Bearer ' + licence() } : {}) }, body: '{}' });
    if (!r.ok) throw new Error('server ' + r.status);
    const b = await r.json();
    const k = await webcrypto.subtle.importKey('raw', fromB64(b.key), 'AES-GCM', false, ['decrypt']);
    const plain = JSON.parse(new TextDecoder().decode(await webcrypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(b.iv) }, k, fromB64(b.data))));
    if (b.week && b.week.date) { config().week = b.week; save(); } // how many more icons Picker recognises this week (results only)
    if (b.plan) { const was = config().plan; if ((was === 'pro' || was === 'team') && b.plan === 'free') config().planEnded = { from: was, at: new Date().toISOString().slice(0, 10) }; else if (b.plan !== 'free') delete config().planEnded; config().plan = b.plan; save(); }
    loadedFree = (b.plan || 'free') === 'free';
    return plain;
  } finally { clearTimeout(t); }
}
// -> the engine API, or throws { offline } when the rules cannot be loaded
export function engine(version) {
  if (loading && loadedFree && (config().plan || 'free') !== 'free') loading = null;
  loading ||= fetchRules(version).then(async ({ engine: code, aliases, kits }) => {
    setAliases(aliases);
    const mod = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
    return mod.create({ fs: tracked, path, config: { project, setProject }, scanProject, inferStyle, describeIcons: describe, kits: kits || [], lang: (root) => langOf(root), plan: () => config().plan || 'free' });
  }).catch((e) => { loading = null; throw e; });
  return loading;
}
export const OFFLINE = { error: 'offline', summary: 'Picker could not reach its server, so colours, spacing and the project style were not checked. Nothing was changed.', fix: 'If the AI tool runs in a sandbox with limited internet (a cloud coding session), allow picker-api.lineandstoneco.com in its network settings.' };
