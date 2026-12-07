// Screenshots of the user's own running app, before and after a fix, for the before/after page. Uses a Chrome or
// Edge already on this computer through its DevTools protocol (no download, no extra package). The app must be
// running locally (a dev server). Images are written to .picker/screens/ and never leave this computer.
// Anything missing (no browser, no app running, Node without WebSocket) means no screens: the page then shows code.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { tmpdir } from 'node:os';

export const W = 1280, H = 900;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function findBrowser() {
  const env = process.env.PICKER_CHROME || process.env.CHROME_PATH;
  if (env && existsSync(env)) return env;
  const fixed = process.platform === 'darwin'
    ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Brave Browser.app/Contents/MacOS/Brave Browser']
    : process.platform === 'win32'
      ? [process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap((d) => [join(d, 'Google/Chrome/Application/chrome.exe'), join(d, 'Microsoft/Edge/Application/msedge.exe')])
      : ['/opt/pw-browsers/chromium', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge', '/snap/bin/chromium'];
  for (const f of fixed) if (existsSync(f)) return f;
  if (process.platform !== 'win32') for (const n of ['google-chrome', 'chromium', 'chromium-browser']) { try { const p = execFileSync('which', [n], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); if (p) return p; } catch {} }
  return null;
}

// One headless browser session: open(url) -> { rects(selectors), shot() }
async function browser() {
  if (typeof WebSocket !== 'function') return null;
  const exe = findBrowser(); if (!exe) return null;
  const dir = mkdtempSync(join(tmpdir(), 'picker-shot-'));
  const args = ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio', '--no-proxy-server', `--window-size=${W},${H}`];
  if (process.getuid && process.getuid() === 0) args.push('--no-sandbox');
  const proc = spawn(exe, [...args, 'about:blank'], { stdio: 'ignore' });
  const close = () => { try { proc.kill(); } catch {} setTimeout(() => { try { rmSync(dir, { recursive: true, force: true }); } catch {} }, 500); };
  let port = null;
  for (let i = 0; i < 100 && !port; i++) { await sleep(100); try { port = readFileSync(join(dir, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  if (!port) { close(); return null; }
  try {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    let id = 0; const wait = new Map(), events = [];
    ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && wait.has(d.id)) { wait.get(d.id)(d); wait.delete(d.id); } else if (d.method) events.push(d.method); };
    const send = (method, params = {}) => new Promise((r) => { const n = ++id; wait.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
    return {
      async open(url) {
        events.length = 0; const r = await send('Page.navigate', { url });
        if (r.result?.errorText) return false;
        for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
        await evaluate('document.fonts && document.fonts.ready.then(() => 1)'); await sleep(400);
        return true;
      },
      // the first visible element for each selector, in page pixels (top of the page only)
      rects: (sels) => evaluate(`(${((list, w, h) => list.map((s) => { let els = []; try { els = [...document.querySelectorAll(s)]; } catch { return null; }
        for (const e of els) { const r = e.getBoundingClientRect(); if (r.width > 2 && r.height > 2 && r.bottom > 0 && r.top < h && r.right > 0 && r.left < w) return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; } return null; })).toString()})(${JSON.stringify(sels)}, ${W}, ${H})`),
      async shot() { const r = await send('Page.captureScreenshot', { format: 'webp', quality: 82, clip: { x: 0, y: 0, width: W, height: H, scale: 1 } }); return r.result?.data ? Buffer.from(r.result.data, 'base64') : null; },
      close() { try { ws.close(); } catch {} close(); },
    };
  } catch { close(); return null; }
}

// Pages to show when the caller names none: the home page and a few others the project has as HTML files.
export function guessPages(root, max = 4) {
  const pages = ['/'], seen = new Set(['/']);
  const walk = (d, depth) => { if (depth > 3 || pages.length >= max) return; let es = []; try { es = readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const e of es) { if (pages.length >= max) return; if (e.isDirectory() && !/^(\.|node_modules$|dist$|build$|out$|vendor$)/.test(e.name)) walk(join(d, e.name), depth + 1);
      else if (e.name === 'index.html' && d !== root) { const p = '/' + relative(root, d).split(sep).join('/') + '/'; if (!seen.has(p) && !/(^|\/)(public|src|static|site|www)\/$/.test(p)) { seen.add(p); pages.push(p); } } } };
  walk(root, 0); return pages;
}

const NAME = (p) => p === '/' ? 'Home' : p.replace(/\/$/, '').split('/').pop().replace(/[-_]/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

// Phase 1, before the change: screenshots and where each place is. Returns a capture to finish after the change.
export async function captureBefore(root, { url, pages }, items, rid = 'latest') {
  const b = await browser(); if (!b) return null;
  const base = url.replace(/\/$/, ''), list = (pages && pages.length ? pages : guessPages(root)).slice(0, 6);
  const sels = [...new Set(items.map((i) => i.selector).filter(Boolean))];
  const dir = join(root, '.picker', 'screens'); mkdirSync(dir, { recursive: true });
  const shots = [];
  try {
    for (const [n, p] of list.entries()) {
      if (!(await b.open(base + p))) continue;
      const img = await b.shot(); if (!img) continue;
      writeFileSync(join(dir, `${rid}-${n}-before.webp`), img);
      const rects = sels.length ? await b.rects(sels) : [];
      shots.push({ n, path: p, name: NAME(p), before: `screens/${rid}-${n}-before.webp`, rb: Object.fromEntries(sels.map((s, i) => [s, rects?.[i] || null])) });
    }
  } finally { b.close(); }
  return shots.length ? { base, sels, shots, rid } : null;
}

// Phase 2, after the change: the same pages again, then the marks (a numbered box per changed place).
export async function captureAfter(root, cap, items, { wait = 1500 } = {}) {
  if (!cap) return [];
  await sleep(wait); // let the dev server reload
  const b = await browser(); if (!b) return [];
  const dir = join(root, '.picker', 'screens');
  try {
    for (const s of cap.shots) {
      if (!(await b.open(cap.base + s.path))) continue;
      const img = await b.shot(); if (img) { writeFileSync(join(dir, `${cap.rid}-${s.n}-after.webp`), img); s.after = `screens/${cap.rid}-${s.n}-after.webp`; }
      const sels = [...new Set([...cap.sels, ...items.map((i) => i.selector).filter(Boolean)])];
      const rects = sels.length ? await b.rects(sels) : [];
      s.ra = Object.fromEntries(sels.map((x, i) => [x, rects?.[i] || null]));
    }
  } finally { b.close(); }
  return cap.shots.map((s) => {
    const marks = [], used = new Set();
    for (const it of items) {
      const a = s.ra?.[it.selector] || null, bf = s.rb?.[it.selector] || null;
      if (!a && !bf) continue;
      // one box per element: several changes on the same element share it
      const k = JSON.stringify(a || bf), same = marks.find((m) => JSON.stringify(m.a) === k);
      if (same) { const more = it.label.split(': ').slice(1).join(': '); if (more && !same.label.includes(more)) same.label += ', ' + more; continue; }
      if (used.has(k)) continue; used.add(k);
      marks.push({ kind: it.kind, label: it.label, file: it.file, line: it.line, a: a || bf, b: bf || a });
      if (marks.length >= 12) break;
    }
    return { name: s.name, path: s.path, url: cap.base + s.path, before: s.before, after: s.after || null, w: W, h: H, marks };
  });
}

// A check (nothing changed): the screens as they are now, with the places that are off marked.
export async function captureNow(root, opt, items, rid) {
  const cap = await captureBefore(root, opt, items, rid); if (!cap) return [];
  return cap.shots.map((s) => {
    const marks = [], used = new Set();
    for (const it of items) { const r = s.rb?.[it.selector]; if (!r) continue; const k = JSON.stringify(r), same = marks.find((m) => JSON.stringify(m.a) === k);
      if (same) { const more = it.label.split(': ').slice(1).join(': '); if (more && !same.label.includes(more)) same.label += ', ' + more; continue; }
      if (used.has(k)) continue; used.add(k); marks.push({ kind: it.kind, label: it.label, a: r, b: r }); if (marks.length >= 12) break; }
    return { name: s.name, path: s.path, url: cap.base + s.path, before: s.before, after: null, w: W, h: H, marks };
  });
}
