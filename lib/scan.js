// Scans a project ON THIS COMPUTER for icon imports from known libraries.
// Nothing here leaves the machine: only icon names and library ids are later sent to the Picker server.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, extname } from 'node:path';

const EXT = new Set(['.js', '.jsx', '.ts', '.tsx', '.mjs', '.cjs', '.vue', '.svelte', '.astro', '.mdx']);
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', '.next', '.nuxt', 'out', 'coverage', '.turbo', '.svelte-kit', '.vercel', '.output', 'vendor', '.cache', '.parcel-cache', 'storybook-static']);
const MAX_FILES = 5000, MAX_BYTES = 1_000_000;

// import source -> library id. Order matters (first match wins).
const SOURCES = [
  [/^(lucide-react|lucide-vue-next|lucide-vue|lucide-svelte|lucide-solid|lucide-preact|lucide-react-native|@lucide\/[\w-]+)$/, 'lucide'],
  [/^@heroicons\/(react|vue)\/(24|20|16)\/(outline|solid)$/, 'heroicons'],
  [/^@tabler\/icons-(react|vue|svelte|solidjs|preact|react-native)$/, 'tabler'],
  [/^(@phosphor-icons\/(react|vue|web)|phosphor-react|phosphor-vue|phosphor-svelte)(\/.*)?$/, 'phosphor'],
  [/^(react-feather|vue-feather-icons|feather-icons-react|svelte-feather-icons)$/, 'feather'],
  [/^(@mui\/icons-material|@material-ui\/icons)(\/[\w]+)?$/, 'material'],
  [/^react-icons\/lu$/, 'lucide'], [/^react-icons\/hi2?$/, 'heroicons'], [/^react-icons\/tb$/, 'tabler'],
  [/^react-icons\/pi$/, 'phosphor'], [/^react-icons\/fi$/, 'feather'], [/^react-icons\/md$/, 'material'],
  [/^@lineandstone\/icons-(react|vue)$/, 'lineandstone'],
];
export const libraryOf = (src) => { for (const [re, lib] of SOURCES) if (re.test(src)) return lib; return null; };

const IMPORT = /import\s+(?:type\s+)?([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
const lineAt = (text, idx) => { let n = 1; for (let i = 0; i < idx; i++) if (text.charCodeAt(i) === 10) n++; return n; };

function* walk(dir, root, count) {
  let entries = []; try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (count.n >= MAX_FILES) return;
    if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.startsWith('.')) yield* walk(join(dir, e.name), root, count); }
    else if (e.isFile() && EXT.has(extname(e.name))) { count.n++; yield join(dir, e.name); }
  }
}

// Parses one import clause into [{ icon (as exported by the library), local (name used in this file) }]
function specifiers(clause, src, lib) {
  const out = [];
  const named = clause.match(/\{([\s\S]*?)\}/);
  if (named) for (const part of named[1].split(',')) {
    const m = part.trim().replace(/^type\s+/, '').match(/^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/);
    if (m && /^[A-Z]/.test(m[1]) && !/^(Icon|IconProps|LucideIcon|LucideProps|SvgIconProps)$/.test(m[1])) out.push({ icon: m[1], local: m[2] || m[1] });
  }
  const def = clause.replace(/\{[\s\S]*?\}/, '').replace(/,\s*$/, '').trim().replace(/,$/, '');
  if (def && /^[A-Za-z_$][\w$]*$/.test(def) && !def.startsWith('*')) {
    // default import: MUI per-icon path ("@mui/icons-material/Search") or phosphor per-icon path
    const tail = src.split('/').pop();
    if (lib === 'material' && /^[A-Z]/.test(tail)) out.push({ icon: tail, local: def });
    else if (lib === 'phosphor' && /^[A-Z]/.test(tail)) out.push({ icon: tail, local: def });
  }
  return out;
}

// Size and stroke width written on one JSX/Vue icon tag, e.g. <Search size={20} strokeWidth={1.5} />,
// <TrashIcon className="h-5 w-5" />, <DeleteIcon fontSize="small" />. Only literal values are read.
const MUI_SIZE = { small: 20, medium: 24, inherit: null, large: 35 };
function tagText(text, at) {
  let depth = 0, i = at;
  for (; i < text.length && i - at < 600; i++) { const ch = text[i]; if (ch === '{') depth++; else if (ch === '}') depth--; else if (ch === '>' && depth <= 0) return text.slice(at, i + 1); }
  return null;
}
const num = (v) => (v == null ? null : Number(v));
export function tagProps(tag) {
  if (!tag) return {};
  const attr = (n) => { const m = tag.match(new RegExp(`(?:^|\\s)${n}\\s*=\\s*(?:\\{\\s*["']?([\\d.]+)(?:px)?["']?\\s*\\}|["']([\\d.]+)(?:px)?["'])`)); return m ? num(m[1] || m[2]) : null; };
  let size = attr('size') ?? attr(':size') ?? attr('width') ?? attr(':width');
  if (size == null) { const m = tag.match(/fontSize\s*=\s*["'{]\s*["']?(small|medium|large)/); if (m) size = MUI_SIZE[m[1]]; }
  if (size == null) { const m = tag.match(/class(?:Name)?\s*=\s*["'{`][^"'`}]*\b(?:size|w|h)-(\d+(?:\.5)?)\b/); if (m) size = Number(m[1]) * 4; }
  if (size == null) { const m = tag.match(/class(?:Name)?\s*=\s*["'{`][^"'`}]*\b(?:size|w|h)-\[(\d+)px\]/); if (m) size = Number(m[1]); }
  const stroke = attr('strokeWidth') ?? attr(':stroke-width') ?? attr('stroke-width') ?? attr(':strokeWidth') ?? attr('stroke');
  const out = {}; if (size) out.size = size; if (stroke) out.strokeWidth = stroke; return out;
}

export function scanProject(root) {
  const files = [], uses = [];
  const count = { n: 0 };
  for (const file of walk(root, root, count)) {
    let text; try { if (statSync(file).size > MAX_BYTES) continue; text = readFileSync(file, 'utf8'); } catch { continue; }
    if (!text.includes('import')) continue;
    let m; IMPORT.lastIndex = 0; let found = false;
    while ((m = IMPORT.exec(text))) {
      const src = m[2], lib = libraryOf(src); if (!lib) continue;
      const importLine = lineAt(text, m.index), importEnd = importLine + (m[0].match(/\n/g) || []).length;
      for (const s of specifiers(m[1], src, lib)) {
        found = true;
        const re = new RegExp(`<${s.local}\\b|\\b${s.local}\\b(?![\\w$])`, 'g'); const lines = new Set();
        const props = [];
        let u; while ((u = re.exec(text))) {
          const ln = lineAt(text, u.index); if (ln >= importLine && ln <= importEnd) continue;
          lines.add(ln);
          if (text[u.index] === '<') { const p = tagProps(tagText(text, u.index)); if (p.size || p.strokeWidth) props.push({ line: ln, ...p }); }
        }
        uses.push({ file: relative(root, file), lib, source: src, icon: s.icon, local: s.local, importLine, lines: [...lines].sort((a, b) => a - b), ...(props.length ? { props } : {}) });
      }
    }
    if (found) files.push(relative(root, file));
  }
  const byLib = {};
  for (const u of uses) { const b = (byLib[u.lib] ||= { icons: new Set(), places: 0, files: new Set() }); b.icons.add(u.icon); b.places += Math.max(1, u.lines.length); b.files.add(u.file); }
  const libraries = Object.entries(byLib).map(([lib, b]) => ({ library: lib, icons: b.icons.size, places: b.places, files: b.files.size })).sort((a, b) => b.places - a.places);
  return { root, scannedFiles: count.n, truncated: count.n >= MAX_FILES, filesWithIcons: files.length, libraries, mixed: libraries.length > 1, uses };
}
