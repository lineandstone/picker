// The before/after page talks to Picker on this computer (founder 12-06: no "submit all" step, every click counts).
// A small web server inside the running Picker, reachable only from this computer (127.0.0.1). It serves the
// project's .picker pages and takes three actions from them: keep a place, change a place, undo a change.
// Each page load gets a random token that other web pages cannot read; every action must carry it.
// Nothing here talks to the internet, and the pages it serves stay on this computer.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { styleOf, forPage } from './share.js';
import { t, langOf } from './i18n.js';

const PORT = +process.env.PICKER_PORT || 47615; // tried first, so links stay the same between sessions
const FILES = /^(report(-[\w-]+)?\.html|timeline\.html|preview\.html|screens\/[\w.-]+\.webp)$/;
const TYPES = { html: 'text/html; charset=utf-8', webp: 'image/webp', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' };
// the project's own font files (only those its CSS loads with @font-face), so the share card is set in them
let fontCache = new Map();
const fontsFor = (root) => { const c = fontCache.get(root); if (c && Date.now() - c.at < 60e3) return c.st; let st = null; try { st = styleOf(root); } catch {} fontCache.set(root, { at: Date.now(), st }); return st; };
const MAX_BODY = 64 * 1024;

let srv = null, base = null, token = null, handlers = null, lastUse = Date.now();
const roots = new Map(); // id -> project folder (ids, not paths, go in the address)
const idOf = (root) => { const id = createHash('sha256').update(resolve(root)).digest('hex').slice(0, 12); roots.set(id, resolve(root)); return id; };
const same = (a, b) => { const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || '')); return x.length === y.length && timingSafeEqual(x, y); };

// What each place on the page is now: kept, changed or undone. Survives a reload; cleared by a new check.
const DEC = (root) => join(root, '.picker', 'decisions.json');
export const placeKey = (p) => `${p.file}:${p.line}:${String(p.value ?? p.from ?? '').toLowerCase()}`;
export function decisions(root) { try { return JSON.parse(readFileSync(DEC(root), 'utf8')); } catch { return {}; } }
export function decide(root, key, state) {
  const d = decisions(root); if (state) d[key] = { ...state, at: new Date().toISOString() }; else delete d[key];
  try { writeFileSync(DEC(root), JSON.stringify(d, null, 1)); } catch {}
}
export function clearDecisions(root) { try { writeFileSync(DEC(root), '{}'); } catch {} }

const send = (res, code, body, type = 'application/json; charset=utf-8') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY' });
  res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
};

async function onRequest(req, res) {
  lastUse = Date.now();
  // only this computer, by its own address (stops other sites reaching it through a look-alike host name)
  const host = String(req.headers.host || ''), port = srv.address().port;
  if (host !== `127.0.0.1:${port}` && host !== `localhost:${port}`) return send(res, 403, { ok: false, error: 'host' });
  const origin = req.headers.origin;
  if (origin && origin !== `http://127.0.0.1:${port}` && origin !== `http://localhost:${port}`) return send(res, 403, { ok: false, error: 'origin' });
  const u = new URL(req.url, base), [, id, ...rest] = u.pathname.split('/'), root = roots.get(id), sub = rest.join('/');
  if (!root) return req.method === 'GET' ? send(res, 404, '<!doctype html><meta charset="utf-8"><title>Picker</title><p style="font:16px system-ui;margin:40px">This Picker page is not open right now. In the project folder, run <code>npx -y @lineandstone/icons-mcp report</code> to open it again.</p>', TYPES.html) : send(res, 404, { ok: false, error: 'not-found', summary: 'This page is out of date. Open it again from Picker.' });

  if (req.method === 'GET') {
    const fm = sub.match(/^fonts\/(\d+)\.(woff2?|ttf|otf)$/);
    if (fm) { const x = (fontsFor(root)?.fonts || [])[+fm[1]]; if (!x || x.ext !== fm[2]) return send(res, 404, 'Not found', 'text/plain'); try { return send(res, 200, readFileSync(x.file), TYPES[fm[2]]); } catch { return send(res, 404, 'Not found', 'text/plain'); } }
    if (!FILES.test(sub)) return send(res, 404, { ok: false, error: 'not-found' });
    const f = join(root, '.picker', sub); if (!existsSync(f)) return send(res, 404, 'Not found', 'text/plain');
    const ext = sub.split('.').pop();
    if (ext !== 'html') return send(res, 200, readFileSync(f), TYPES[ext]);
    const live = { url: `${base}/${id}`, lang: langOf(root), token, decided: decisions(root), fonts: (forPage(fontsFor(root), `${base}/${id}/fonts`) || {}).fonts || [] };
    const tag = `<script>window.PICKER_LIVE=${JSON.stringify(live).replace(/</g, '\\u003c')}</script>`;
    const html = readFileSync(f, 'utf8'), at = html.indexOf('<script');
    return send(res, 200, at < 0 ? html + tag : html.slice(0, at) + tag + html.slice(at), TYPES.html);
  }
  if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'method' });
  if (!/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 415, { ok: false, error: 'json' });
  let raw = ''; for await (const c of req) { raw += c; if (raw.length > MAX_BODY) return send(res, 413, { ok: false, error: 'too-big' }); }
  let body; try { body = JSON.parse(raw); } catch { return send(res, 400, { ok: false, error: 'json' }); }
  if (!same(body.token, token)) return send(res, 403, { ok: false, error: 'token', summary: t(langOf(root), 'a.stale') });
  const h = handlers && handlers[sub];
  if (!h) return send(res, 404, { ok: false, error: 'not-found' });
  try { const r = await h(root, body); return send(res, r && r.status || 200, r); } catch (e) { return send(res, 500, { ok: false, error: 'failed', summary: t(langOf(root), 'a.failed') }); }
}

// Start once per Picker process. Resolves to the base address, or null when no port could be opened.
export function startLive(h) {
  if (h) handlers = h;
  if (srv) return Promise.resolve(base);
  token = randomBytes(24).toString('hex');
  const listen = (p) => new Promise((ok, no) => { const s = createServer((q, r) => onRequest(q, r).catch(() => { try { send(r, 500, { ok: false }); } catch {} })); s.once('error', no); s.listen(p, '127.0.0.1', () => ok(s)); });
  return listen(PORT).catch(() => listen(0)).then((s) => { srv = s; s.unref(); base = `http://127.0.0.1:${s.address().port}`; idOf(process.cwd()); return base; }).catch(() => null);
}
export const liveUrl = (root, page = 'report.html') => (srv ? `${base}/${idOf(root)}/${page}` : null);
export const register = (root) => idOf(root);
export const idle = () => Date.now() - lastUse;
export function stopLive() { if (srv) { srv.close(); srv = null; base = null; } }
// for the CLI: keep the process alive while the page is in use
export const hold = () => srv && srv.ref();
