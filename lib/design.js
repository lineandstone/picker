// Picker 2.0: help the user set down one style spec for their project, and hand it to their own AI as files.
// Everything here runs on this computer and writes only the files the user asked for. Nothing is uploaded.
// The spec is built from the user's answers (their AI can read the project first and fill in what it finds),
// a LINE & STONE style kit (free base colours, or the full kit from their download), or both.
import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { searchDirs, openZip } from './locate.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const BASE = JSON.parse(readFileSync(join(HERE, '..', 'data', 'kits-base.json'), 'utf8'));
import { MARK, SITE, LIBS, CORNERS, SPACING, TYPE, SHADOW, ROLES, contrast, buildSpecWith, designMd, dtcg, css, tailwind, swift, compose, agentRules, handoff, mix } from './spec.js';
export { CORNERS, SPACING, TYPE, SHADOW, ROLES, contrast, buildSpecWith, designMd, dtcg, css, tailwind, swift, compose, agentRules, handoff, mix };

// ---------- kits: free base colours, and full kits the user downloaded ----------
const KITFILE = /line-?(and|&)?-?stone[-_ ]([a-z-]+?)[-_ ]kit/i;
function ownedKits(dirs = searchDirs(true)) {
  const out = new Map();
  const look = (dir, depth) => {
    let names = []; try { names = readdirSync(dir); } catch { return; }
    for (const name of names) {
      const p = join(dir, name), m = name.match(KITFILE);
      if (m && !out.has(m[2].toLowerCase())) { const k = readKit(p); if (k) out.set(m[2].toLowerCase(), { ...k, from: p }); }
      else if (depth === 0 && /line.?(and|&).?stone/i.test(name)) look(p, 1);
    }
  };
  for (const d of dirs) look(d, 0);
  return out;
}
function readKit(p) {
  try {
    if (/\.zip$/i.test(p)) { const z = openZip(p); for (const n of z.entries.keys()) if (/\/picker\/[^/]+\.json$/.test(n)) return JSON.parse(z.read(n)); return null; }
    if (statSync(p).isDirectory()) { const d = join(p, 'picker'); const f = readdirSync(d).find((x) => x.endsWith('.json')); return f ? JSON.parse(readFileSync(join(d, f), 'utf8')) : null; }
  } catch { return null; }
  return null;
}
export function listKits(dirs) {
  const owned = ownedKits(dirs);
  return BASE.kits.map((k) => ({ id: k.id, title: k.title, mood: k.mood, best_for: k.best_for, have: owned.has(k.id) ? 'full kit (from your download)' : 'base colours (free)', preview: `${SITE}/picker/kits/#${k.id}` }));
}

// ---------- the questions ----------
export function questions({ kit } = {}) {
  const base = kit ? BASE.kits.find((k) => k.id === kit) : null;
  return {
    how: 'Fill in what the project already has first (read its theme, CSS variables, Tailwind config or asset catalog), then ask the user only the questions still open, one block at a time, each with its default so they can just say "yes". Never ask about something the project already answers clearly; tell the user what you found instead. When done, call save_style with the answers.',
    kits: listKits(),
    blocks: [
      { id: 'icons', ask: 'Which icon set, at what size and stroke?', fields: { library: { options: ['current', ...LIBS], default: 'current', note: 'Default: keep the icon set the project already uses (pass its name, e.g. lucide or sf-symbols, when you know it). LINE & STONE icons are optional; offer them only if the user wants new icons. A new project with no icon set yet: ask which set to use (do not pass current), mentioning that LINE & STONE has free icons and the platform\'s own set (SF Symbols, Material Symbols) is also fine.' }, size: { options: [16, 20, 22, 24], default: 20 }, stroke: { options: [1, 1.25, 1.5, 2], default: 1.5 } } },
      { id: 'colours', ask: base ? `Use the ${base.title} colours, or keep the project's own?` : 'Keep the project\'s own colours, or start from a LINE & STONE kit?', fields: { kit: { options: [null, ...BASE.kits.map((k) => k.id)], default: kit || null, note: 'null = the project\'s own colours. A kit gives the 4 main colours free; the full kit (every role, light and dark) comes with the kit download.' }, roles: { roles: ROLES, note: 'For each role give a light value, and a dark value if the app has a dark mode. Read them from the project where they exist; leave a role out if the project has no such use.' }, dark: { options: [true, false], default: true } } },
      { id: 'spacing', ask: 'Spacing on a 4px or an 8px grid?', fields: { grid: { options: [4, 8], default: 4, scales: SPACING } } },
      { id: 'corners', ask: 'Which corner style?', fields: { style: { options: Object.keys(CORNERS), default: 'soft', medium: CORNERS, note: 'Sharp 2px, soft 6px, round 12px, pill = round with fully round buttons and tags. Small, medium and large follow from the one choice. If the project already has a clear medium radius, pass it as medium.' } } },
      { id: 'type', ask: 'Compact or comfortable text sizes, and which fonts?', fields: { scale: { options: Object.keys(TYPE), default: 'compact', scales: TYPE }, heading_font: { default: 'system-ui' }, body_font: { default: 'system-ui' } } },
      { id: 'depth', ask: 'Flat, soft or raised shadows?', fields: { shadow: { options: Object.keys(SHADOW), default: 'soft' } } },
    ],
  };
}

export function buildSpec(a = {}) { return buildSpecWith(a, { BASE, owned: a.kit ? ownedKits(a._dirs).get(a.kit) || null : null }); }

// Which platforms the project has (by its files), so only the theme files it can use are written.
export function platformsOf(root) {
  const has = (f) => existsSync(join(root, f)); let names = []; try { names = readdirSync(root); } catch {}
  const p = new Set();
  if (has('package.json') || names.some((n) => /\.(html|css)$/.test(n))) p.add('web');
  if (has('Package.swift') || names.some((n) => /\.xcodeproj$|\.xcworkspace$/.test(n))) p.add('ios');
  if (has('build.gradle') || has('build.gradle.kts') || has('settings.gradle') || has('settings.gradle.kts')) p.add('android');
  return [...p];
}
const deps = (dir) => { try { const j = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8')); return { ...j.dependencies, ...j.devDependencies }; } catch { return {}; } };
// the folder itself and its parents up to the repository or workspace root (a monorepo often keeps tailwind at the root)
const upward = (root) => { const out = []; let d = root; for (let i = 0; i < 6; i++) { out.push(d); if (existsSync(join(d, '.git')) || isWorkspaceRoot(d)) break; const up = dirname(d); if (up === d) break; d = up; } return out; };
const usesTailwind = (root) => upward(root).some((d) => !!deps(d).tailwindcss);
const usesUno = (root) => upward(root).some((d) => !!deps(d).unocss);
// A monorepo root: pnpm/npm/yarn workspaces, turbo, nx or lerna. Returns its app packages (folders with a package.json).
export function isWorkspaceRoot(root) {
  if (['pnpm-workspace.yaml', 'turbo.json', 'nx.json', 'lerna.json'].some((f) => existsSync(join(root, f)))) return true;
  try { return !!JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).workspaces; } catch { return false; }
}
export function workspaceApps(root) {
  if (!isWorkspaceRoot(root)) return [];
  const out = [];
  for (const g of ['apps', 'packages', 'examples']) { let names = []; try { names = readdirSync(join(root, g)); } catch { continue; }
    for (const n of names) if (existsSync(join(root, g, n, 'package.json')) && (g === 'apps' || existsSync(join(root, g, n, 'src')))) out.push(`${g}/${n}`); }
  return out.slice(0, 12);
}

// Write the spec into the project. Files already there that Picker did not write are not overwritten without confirm.
export function saveStyle(a = {}) {
  const root = resolve(a.path || process.cwd());
  const s = buildSpec(a); if (s.error) return s;
  const plats = Array.isArray(a.platforms) && a.platforms.length ? a.platforms : platformsOf(root);
  const out = [['design/tokens.json', JSON.stringify(dtcg(s), null, 2) + '\n']];
  if (s.dark) out.push(['design/tokens.dark.json', JSON.stringify(dtcg(s, 'dark'), null, 2) + '\n']);
  if (plats.includes('web') || !plats.length) { out.push(['design/theme.css', css(s)]); if (usesTailwind(root) || a.tailwind) out.push(['design/tailwind.css', tailwind(s)]); }
  if (plats.includes('ios')) out.push(['design/Theme.swift', swift(s)]);
  if (plats.includes('android')) out.push(['design/Theme.kt', compose(s)]);
  out.unshift(['DESIGN.md', designMd(s, out.map(([f]) => f).filter((f) => f !== 'design/tokens.json' && f !== 'design/tokens.dark.json'))]);
  const theirs = out.filter(([f]) => existsSync(join(root, f)) && !readFileSync(join(root, f), 'utf8').includes(MARK)).map(([f]) => f);
  if (theirs.length && !a.confirm) return { ask: `${theirs.join(', ')} already exist${theirs.length === 1 ? 's' : ''} and Picker did not write ${theirs.length === 1 ? 'it' : 'them'}. Replace ${theirs.length === 1 ? 'it' : 'them'}?`, next: 'Ask the user once. On yes call save_style again with the same answers and confirm: true.' };
  for (const [f, text] of out) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), text); }
  // the rules section in the files the user's AI reads (only the ones the project has; AGENTS.md if none)
  const ruleFiles = ['AGENTS.md', 'CLAUDE.md', 'GEMINI.md', '.github/copilot-instructions.md'].filter((f) => existsSync(join(root, f)));
  const targets = ruleFiles.length ? ruleFiles : ['AGENTS.md'], block = agentRules(s), re = new RegExp(`<!-- ${MARK} -->[\\s\\S]*?<!-- /${MARK} -->\\n?`);
  for (const f of targets) { const p = join(root, f), prev = existsSync(p) ? readFileSync(p, 'utf8') : ''; writeFileSync(p, re.test(prev) ? prev.replace(re, block) : (prev ? prev.replace(/\n*$/, '\n\n') : '') + block); }
  const files = [...out.map(([f]) => f), ...targets.map((f) => `${f} (Design section)`)];
  const apps = workspaceApps(root);
  if (apps.length) s.notes.push(`This is a monorepo. The spec is saved once at the root for every package (${apps.join(', ')}); each app imports design/theme.css by a relative path. To give one app its own spec, save again with path set to that app.`);
  if ((plats.includes('web') || !plats.length) && usesUno(root) && !usesTailwind(root)) s.notes.push('This project uses UnoCSS: point its theme colours at the CSS variables in design/theme.css (for example brand: "var(--color-brand)").');
  return { summary: `Saved the style spec in this project: ${files.join(', ')}.`, files, notes: s.notes.length ? s.notes : undefined, spec: s,
    next: 'Tell the user in one or two lines what was saved and where. Offer once to show it on sample screens (preview_style). If the project does not use these theme files yet, offer to wire them in (import theme.css, add Theme.swift to the app target; on Android design/Theme.kt is outside the Gradle source set, so copy it into the app\'s theme package and change its package line, or point the existing theme at its values); do it only after they agree.' };
}

export { MARK, relative };
