// Ported from Icon Picker 0.3.x (same behaviour: finds the buyer's own LINE & STONE download; local only).
// Finds the buyer's own LINE & STONE download on this computer, unzipped folder or the .zip itself.
// Everything stays local: we only list folder names and read SVG files; nothing is uploaded.
import { readdirSync, statSync, openSync, readSync, fstatSync, readFileSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';
import { homedir } from 'node:os';
import { inflateRawSync } from 'node:zlib';

const HOME = homedir();
const KIT = /^line-?(and|&)?-?stone[-_ ]?icons[-_ ]?(basic|pro|team)/i; // lineandstone-icons-pro-v1.1.0[.zip], "… 2", "(1)"
const BRAND = /line.?(and|&).?stone/i;
const SVG = /(^|\/)svg\/1px\/([^/]+)\/([^/]+)\.svg$/;

// Where browsers put downloads. On macOS each folder may ask the user for permission once,
// so the background scan stays in Downloads and Desktop; `setup` (run by the user) looks further.
export function searchDirs(wide = false) {
  const d = [join(HOME, 'Downloads'), join(HOME, 'Desktop')];
  if (wide || process.platform !== 'darwin') d.push(join(HOME, 'Documents'));
  if (process.platform === 'win32') for (const x of ['Downloads', 'Desktop', 'Documents']) d.push(join(HOME, 'OneDrive', x));
  d.push(join(HOME, '.lineandstone'), process.cwd());
  return [...new Set(d)];
}

// ---------- tiny zip reader (stored / deflate, no zip64; our kits are < 100 MB) ----------
export function openZip(file) {
  const fd = openSync(file, 'r'), size = fstatSync(fd).size;
  const tl = Math.min(size, 65557), tail = Buffer.alloc(tl);
  readSync(fd, tail, 0, tl, size - tl);
  let e = -1;
  for (let i = tl - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip');
  const n = tail.readUInt16LE(e + 10), cs = tail.readUInt32LE(e + 12), co = tail.readUInt32LE(e + 16);
  const cd = Buffer.alloc(cs); readSync(fd, cd, 0, cs, co);
  const entries = new Map();
  for (let k = 0, p = 0; k < n && cd.readUInt32LE(p) === 0x02014b50; k++) {
    const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
    entries.set(cd.toString('utf8', p + 46, p + 46 + nl), { m: cd.readUInt16LE(p + 10), cs: cd.readUInt32LE(p + 20), off: cd.readUInt32LE(p + 42) });
    p += 46 + nl + xl + cl;
  }
  const read = (name) => {
    const en = entries.get(name); if (!en) return null;
    const h = Buffer.alloc(30); readSync(fd, h, 0, 30, en.off);
    const d = Buffer.alloc(en.cs); readSync(fd, d, 0, en.cs, en.off + 30 + h.readUInt16LE(26) + h.readUInt16LE(28));
    return (en.m === 8 ? inflateRawSync(d) : d).toString('utf8');
  };
  return { entries, read };
}

// A source maps icon name -> category and can read one SVG at a given stroke weight.
function fromZip(file) {
  const z = openZip(file), owned = new Map(); let prefix = null;
  for (const name of z.entries.keys()) {
    const m = name.match(SVG); if (!m) continue;
    const pre = name.slice(0, name.length - m[0].length + m[1].length);
    if (prefix === null) prefix = pre; else if (pre !== prefix) continue;
    owned.set(m[3], m[2]);
  }
  if (!owned.size) return null;
  return { kind: 'zip', path: file, owned, read: (n, w) => z.read(`${prefix}svg/${w}px/${owned.get(n)}/${n}.svg`) };
}
function fromDir(dir) {
  const cands = [dir, join(dir, '..')];
  try { for (const x of readdirSync(dir)) cands.push(join(dir, x)); } catch { return null; }
  for (const c of cands) {
    const root = join(c, 'svg');
    try { if (!statSync(join(root, '1px')).isDirectory()) continue; } catch { continue; }
    const owned = new Map();
    for (const cat of readdirSync(join(root, '1px'))) {
      let files = []; try { files = readdirSync(join(root, '1px', cat)); } catch { continue; }
      for (const f of files) if (f.endsWith('.svg')) owned.set(f.slice(0, -4), cat);
    }
    if (owned.size) return { kind: 'folder', path: resolve(c), owned, read: (n, w) => readFileSync(join(root, w + 'px', owned.get(n), n + '.svg'), 'utf8') };
  }
  return null;
}
export function openSource(p) {
  try {
    const st = statSync(p);
    return st.isDirectory() ? fromDir(p) : /\.zip$/i.test(p) ? fromZip(p) : null;
  } catch { return null; }
}

const ver = (s) => (s.match(/v?(\d+)\.(\d+)\.(\d+)/) || [0, 0, 0, 0]).slice(1).map(Number);
const cmpVer = (a, b) => { for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return b[i] - a[i]; return 0; };
const TIER = { team: 3, pro: 2, basic: 1 };

// Every LINE & STONE kit we can see in the given folders (one level deep, or two inside a "LINE & STONE" folder).
export function findKits(dirs) {
  const out = [];
  const look = (dir, depth) => {
    let names = []; try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name);
      if (KIT.test(name)) { let m = 0; try { m = statSync(p).mtimeMs; } catch {} out.push({ path: p, name, v: ver(name), zip: /\.zip$/i.test(name), tier: TIER[(name.match(/basic|pro|team/i) || [''])[0].toLowerCase()] || 0, m }); }
      else if (depth === 0 && BRAND.test(name)) look(p, 1);
    }
  };
  for (const d of dirs) look(d, 0);
  // newest version first, then unzipped folder before zip, then Team > Pro > Basic, then most recent
  return out.sort((a, b) => cmpVer(a.v, b.v) || a.zip - b.zip || b.tier - a.tier || b.m - a.m);
}

// Resolve what this computer has. env = LS_ICONS_DIR (folder or .zip); empty means "look for it".
export function locate(env, { wide = false } = {}) {
  const tried = []; let envBad = false;
  if (env && env.trim()) {
    const p = resolve(env.trim().replace(/^~(?=$|[\\/])/, HOME));
    const s = openSource(p);
    if (s) return { source: s, via: 'LS_ICONS_DIR', tried };
    tried.push(p); envBad = true;
    // fall through: the path may be stale (e.g. a newer download sits in Downloads)
  }
  const dirs = searchDirs(wide);
  for (const k of findKits(dirs)) {
    const s = openSource(k.path);
    if (s) return { source: s, via: 'auto', tried, envBad };
    tried.push(k.path);
  }
  return { source: null, tried, dirs, envBad };
}
export const kitName = (p) => basename(p);
