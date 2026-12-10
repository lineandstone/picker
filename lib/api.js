// Talks to the Picker server. 2.0 asks only for the icon name table; the request carries a random install id and the
// Picker version. Never code, file names, paths, project names or licence codes.
import { config } from './config.js';

export const API = process.env.PICKER_API || 'https://picker-api.lineandstoneco.com';
export async function post(path, body, version, extra = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(API + path, {
      method: 'POST', signal: ctl.signal,
      headers: { 'content-type': 'application/json', 'x-picker-install': config().installId, ...(process.env.PICKER_INTERNAL === '1' ? { 'x-picker-internal': '1' } : {}), 'x-picker-version': version, ...extra },
      body: JSON.stringify(body),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) return { error: data.error || `Picker server error ${r.status}`, ...data };
    return data;
  } catch (e) {
    return { error: 'offline', message: 'Could not reach the Picker server. Searching and inserting LINE & STONE icons and the design spec still work offline.' };
  } finally { clearTimeout(t); }
}
