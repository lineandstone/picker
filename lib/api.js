// Talks to the Picker server. Sends only: icon names, library ids, target library, search words,
// licence code, install id and version. Never code, file names, paths or project names.
import { config, licence } from './config.js';

export const API = process.env.PICKER_API || 'https://picker-api.lineandstoneco.com';
export async function post(path, body, version, extra = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(API + path, {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-picker-install': config().installId, ...(process.env.PICKER_INTERNAL === '1' ? { 'x-picker-internal': '1' } : {}), 'x-picker-version': version, ...(licence() ? { authorization: 'Bearer ' + licence() } : {}), ...extra },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return { error: data.error || `Picker server error ${r.status}`, ...data };
    return data;
  } catch (e) {
    return { error: 'offline', message: 'Could not reach the Picker server. Searching and inserting LINE & STONE icons still work offline; unifying needs a connection.' };
  } finally { clearTimeout(t); }
}
