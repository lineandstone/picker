// Project style (style_spec): which icon library, size and stroke width this project uses.
// Pro / Team: kept on the Picker server with the licence code (a Team shares one spec).
// Free: kept on this computer. Either way only the style itself is stored, never code.
import { resolve, relative, isAbsolute, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { scanProject } from './scan.js';
import { post } from './api.js';
import { licence, project, setProject } from './config.js';

const NAMES = { lucide: 'Lucide', heroicons: 'Heroicons', tabler: 'Tabler', phosphor: 'Phosphor', feather: 'Feather', material: 'Material', lineandstone: 'LINE & STONE' };
const LIBS = Object.keys(NAMES);
const rootOf = (p) => resolve(p || process.cwd());
// Most common value, only when it is a clear majority (more than half); a tie says nothing about the style.
const mostCommon = (xs) => { const c = new Map(); let total = 0; for (const x of xs) if (x != null) { total++; c.set(x, (c.get(x) || 0) + 1); } let best = null, n = 0; for (const [k, v] of c) if (v > n) { best = k; n = v; } return n * 2 > total ? best : null; };

export function describe(s) {
  if (!s) return 'not set';
  return [s.library && NAMES[s.library], s.size && `${s.size}px`, s.strokeWidth && `stroke ${s.strokeWidth}`].filter(Boolean).join(', ');
}

// What the code itself says: most-used library, most common size and stroke width.
export function inferStyle(scan) {
  if (!scan.uses.length) return null;
  const props = scan.uses.flatMap((u) => u.props || []);
  const out = { library: scan.libraries[0].library };
  const size = mostCommon(props.map((p) => p.size)), stroke = mostCommon(props.map((p) => p.strokeWidth));
  if (size) out.size = size; if (stroke) out.strokeWidth = stroke;
  return out;
}

// The account keeps one style per project, not one per licence (a Pro user has more than one project). The project is
// named by a hash of its git remote (the same for every teammate), else of its folder; no path or URL is sent.
export function projectKey(root) {
  let id = null; try { const cfg = readFileSync(join(root, '.git', 'config'), 'utf8'); const u = (cfg.match(/\[remote "origin"\][^[]*?url\s*=\s*(\S+)/) || [])[1]; if (u) id = 'git:' + u.replace(/^(https?:\/\/|git@|ssh:\/\/git@)/, '').replace(':', '/').replace(/\.git$/, '').toLowerCase(); } catch {}
  return createHash('sha256').update(id || 'dir:' + resolve(root)).digest('hex').slice(0, 24);
}
export async function getStyle(root, version) {
  const local = project(root).style || null;
  if (!licence()) return { spec: local, where: 'computer' };
  const r = await post('/v1/style', { project: projectKey(root) }, version);
  if (r.spec) { setProject(root, { style: r.spec }); return { spec: r.spec, where: 'account' }; }
  return { spec: local, where: r.error === 'needs-licence' ? 'computer' : 'computer-offline' };
}

export async function setStyle(root, patch, version) {
  const clean = {};
  if (patch.library && LIBS.includes(patch.library)) clean.library = patch.library;
  if (Number(patch.size) >= 8 && Number(patch.size) <= 128) clean.size = Math.round(Number(patch.size));
  if (Number(patch.strokeWidth) > 0 && Number(patch.strokeWidth) <= 4) clean.strokeWidth = Number(patch.strokeWidth);
  if (!Object.keys(clean).length) return { error: 'Nothing to save: give a library, a size in px or a stroke width.' };
  const spec = { asset_type: 'icon', ...(project(root).style || {}), ...clean };
  setProject(root, { style: spec });
  let where = 'computer';
  if (licence()) { const r = await post('/v1/style', { set: clean, project: projectKey(root) }, version); if (r.spec) { setProject(root, { style: r.spec }); where = 'account'; } }
  return { spec, where };
}

// check_icons: compare the icons in the project (or only the given files) with the project style.
export async function check({ path, files } = {}, version) {
  const root = rootOf(path), scan = scanProject(root);
  let { spec, where } = await getStyle(root, version);
  let inferred = false;
  if (!spec) { spec = inferStyle(scan); inferred = true; if (spec) ({ where } = await setStyle(root, spec, version)); }
  if (!spec) return { summary: 'No icons from the supported libraries in this project yet. Nothing to check.' };
  const want = Array.isArray(files) && files.length ? files.map((f) => (isAbsolute(f) ? relative(root, f) : f).replace(/\\/g, '/')) : null;
  const uses = want ? scan.uses.filter((u) => want.some((f) => u.file.replace(/\\/g, '/') === f || u.file.endsWith('/' + f))) : scan.uses;
  // sizes the user made part of the style ("Make it a rule", kept in .picker/style.json)
  let also = []; try { also = (JSON.parse(readFileSync(join(root, '.picker', 'style.json'), 'utf8')).assets || []).find((a) => a.asset_type === 'icon')?.sizes || []; } catch {}
  const issues = [];
  for (const u of uses) {
    if (spec.library && u.lib !== spec.library) issues.push({ file: u.file, line: u.lines[0] || u.importLine, icon: u.icon, problem: 'library', found: u.lib, want: spec.library });
    for (const p of u.props || []) {
      if (spec.size && p.size && p.size !== spec.size && !also.includes(Number(p.size))) issues.push({ file: u.file, line: p.line, icon: u.icon, problem: 'size', found: p.size, want: spec.size });
      if (spec.strokeWidth && p.strokeWidth && p.strokeWidth !== spec.strokeWidth) issues.push({ file: u.file, line: p.line, icon: u.icon, problem: 'strokeWidth', found: p.strokeWidth, want: spec.strokeWidth });
    }
  }
  const style = describe(spec);
  const note = inferred ? ` Picker read this style from the code and will remember it${where === 'account' ? ' in your account' : ' on this computer'}.` : '';
  if (!issues.length) return { summary: `All ${uses.length} icons match the project style (${style}).${note}`, style: spec, checked: uses.length };
  const lib = issues.filter((i) => i.problem === 'library'), other = issues.length - lib.length;
  const libs = [...new Set(lib.map((i) => NAMES[i.found]))].join(', ');
  const parts = [lib.length && `${lib.length} from ${libs}`, other && `${other} with a different size or stroke`].filter(Boolean).join(', ');
  return {
    summary: `${issues.length} icon${issues.length > 1 ? 's' : ''} break the project style (${style}): ${parts}.${note}`,
    style: spec, checked: uses.length, issues,
    next: lib.length
      ? 'Tell the user the summary in one line and offer to fix it. For library issues, call unify_icons (it previews first). Fix size / stroke issues yourself by editing the listed lines to the wanted values.'
      : 'Tell the user the summary in one line, then fix the listed lines to the wanted size / stroke width yourself (no tool needed).',
  };
}
