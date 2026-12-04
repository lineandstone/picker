// Icon names from other libraries -> LINE & STONE concept names (local table, works offline).
// The table is the 0.3.x name table (data/aliases.json); any-to-any rules live on the Picker server.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
export const ALIASES = JSON.parse(readFileSync(join(HERE, '..', 'data', 'aliases.json'), 'utf8')).libraries;
export const LIBS = ['lucide', 'heroicons', 'tabler', 'phosphor', 'feather', 'material'];
export const LIBNAME = {
  lucide: 'lucide', 'lucide-react': 'lucide', heroicons: 'heroicons', '@heroicons/react': 'heroicons', hero: 'heroicons',
  tabler: 'tabler', '@tabler/icons-react': 'tabler', phosphor: 'phosphor', '@phosphor-icons/react': 'phosphor',
  feather: 'feather', 'react-feather': 'feather', material: 'material', 'material-symbols': 'material',
  'material-icons': 'material', '@mui/icons-material': 'material', lineandstone: 'lineandstone', 'line & stone': 'lineandstone', 'line-and-stone': 'lineandstone',
};
const PREFIX = { Lu: 'lucide', Hi2: 'heroicons', Hi: 'heroicons', Tb: 'tabler', Pi: 'phosphor', Fi: 'feather', Md: 'material' }; // react-icons

// "MagnifyingGlassIcon", "HiOutlineXMark", "IconSearch", "LuLoader2", "search_outlined" -> { lib, name: "kebab-case" }
export function normalize(raw) {
  let s = String(raw || '').trim().split(/[\s.]/).pop(); let lib = null;
  const m = s.match(/^(Lu|Hi2|Hi|Tb|Pi|Fi|Md)(?=[A-Z])/);
  if (m) {
    lib = PREFIX[m[1]]; s = s.slice(m[1].length).replace(/^(Outline|Solid|Mini|Micro)(?=[A-Z])/, '');
    if (lib === 'material') s = s.replace(/^(Outlined|Outline|Round|Sharp|TwoTone)(?=[A-Z])/, '');
  }
  if (/^Icon[A-Z0-9]/.test(s)) { s = s.slice(4); lib = lib || 'tabler'; }
  if (/[A-Za-z0-9]Icon$/.test(s)) { s = s.slice(0, -4); lib = lib || 'heroicons'; }
  s = s.replace(/(Outlined|TwoTone|Rounded|Sharp)$/, '')
    .replace(/([a-z])([A-Z0-9])/g, '$1-$2').replace(/([0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2');
  return { lib, name: s.toLowerCase().replace(/[_\s]+/g, '-').replace(/-+/g, '-').replace(/(\d)-?x-?(\d)/g, '$1x$2').replace(/^-|-$/g, '') };
}

// -> { name, lib, to (LINE & STONE name) | null, match: exact | close | none }
export function toLineAndStone(raw, library, has) {
  const { lib, name } = normalize(raw);
  const pref = LIBNAME[String(library || '').toLowerCase()] || lib;
  const order = pref && LIBS.includes(pref) ? [pref, ...LIBS.filter((l) => l !== pref)] : LIBS;
  const base = name.replace(/-(filled|fill|solid|bold|duotone|outline|outlined|regular|light|thin)$/, ''); // line-only set
  for (const [n, q] of [[name, null], ...(base !== name ? [[base, 'close']] : [])]) {
    for (const l of order) {
      const v = ALIASES[l] && ALIASES[l][n];
      if (v) return { name, lib: l, to: v.replace(/~$/, ''), match: q || (v.endsWith('~') ? 'close' : 'exact') };
    }
    if (has(n)) return { name, lib: null, to: n, match: q || 'exact' };
  }
  return { name, lib: pref || null, to: null, match: 'none' };
}
