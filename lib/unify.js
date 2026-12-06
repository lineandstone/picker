// audit_icons and unify_icons. The scan runs locally; the server only sees icon names and library ids.
import { resolve } from 'node:path';
import { scanProject } from './scan.js';
import { gitState, riskLine } from './git.js';
import { post } from './api.js';
import { config, save, project, setProject } from './config.js';
import { ownsFullSet } from './catalog.js';
import { setStyle, inferStyle } from './style.js';

const NAMES = { lucide: 'Lucide', heroicons: 'Heroicons', tabler: 'Tabler', phosphor: 'Phosphor', feather: 'Feather', material: 'Material', lineandstone: 'LINE & STONE' };
const TARGETS = Object.keys(NAMES);
const rootOf = (p) => resolve(p || process.cwd());

export function audit({ path } = {}) {
  const root = rootOf(path), s = scanProject(root);
  if (!s.uses.length) return { summary: 'No icons from Lucide, Heroicons, Tabler, Phosphor, Feather, Material or LINE & STONE were found in this project.', scannedFiles: s.scannedFiles };
  const parts = s.libraries.map((l) => `${NAMES[l.library]} ${l.icons}`).join(', ');
  return {
    summary: s.mixed ? `This project mixes ${s.libraries.length} icon libraries (${parts}). Say "unify the icons" to make them one style.` : `All icons come from ${NAMES[s.libraries[0].library]} (${s.libraries[0].icons} icons). Nothing to unify.`,
    mixed: s.mixed, libraries: s.libraries, scannedFiles: s.scannedFiles, truncated: s.truncated,
    detail: 'Show the user only the summary. List the icons per file only if they ask.',
    uses: s.uses,
  };
}

// Which library to unify to when the user did not say (spec §0): remembered choice; LINE & STONE for
// pack owners and Pro; otherwise the library the project already uses most (fewest changes).
function pickTarget(arg, root, scan) {
  const t = String(arg || '').toLowerCase().replace(/[^a-z&]/g, '').replace('lineandstone', 'lineandstone').replace('line&stone', 'lineandstone');
  if (TARGETS.includes(t)) return { target: t, why: 'asked' };
  if (project(root).target) return { target: project(root).target, why: 'remembered' };
  if (ownsFullSet() || config().plan === 'pro' || config().plan === 'team') return { target: 'lineandstone', why: 'default' };
  return { target: scan.libraries[0].library, why: 'most-used' };
}

// The server answers with React packages. Other frameworks get their own package of the same library, but only
// where it uses the same component names; otherwise the icon is left as it is (never write a React import into Vue).
const FW_PKG = {
  vue: { lucide: 'lucide-vue-next', tabler: '@tabler/icons-vue', heroicons: '@heroicons/vue/24/outline', lineandstone: '@lineandstone/icons-vue' },
  svelte: { lucide: 'lucide-svelte', tabler: '@tabler/icons-svelte' },
  solid: { lucide: 'lucide-solid', tabler: '@tabler/icons-solidjs' },
  preact: { lucide: 'lucide-preact', tabler: '@tabler/icons-preact' },
  'react-native': { lucide: 'lucide-react-native', tabler: '@tabler/icons-react-native' },
};
function frameworkOf(u) {
  const src = String(u.source || ''), f = String(u.file || '');
  if (/react-native/.test(src)) return 'react-native';
  if (/vue/.test(src) || f.endsWith('.vue')) return 'vue';
  if (/svelte/.test(src) || f.endsWith('.svelte')) return 'svelte';
  if (/solid/.test(src)) return 'solid';
  if (/preact/.test(src)) return 'preact';
  return 'react';
}

export async function unify({ path, target, confirm = false } = {}, version) {
  const root = rootOf(path), s = scanProject(root);
  if (!s.uses.length) return { summary: 'No icons from the supported libraries were found in this project, so there is nothing to unify.' };
  const { target: to, why } = pickTarget(target, root, s);
  const todo = s.uses.filter((u) => u.lib !== to);
  if (!todo.length) return { summary: `All icons already come from ${NAMES[to]}. Nothing to change.` };
  const n = (u) => Math.max(1, (u.lines || []).length);
  const byKey = new Map();
  for (const u of todo) { const k = u.lib + ':' + u.icon, it = byKey.get(k) || { library: u.lib, name: u.icon, uses: 0 }; it.uses += n(u); byKey.set(k, it); }
  const items = [...byKey.values()];
  const r = await post('/v1/unify', { target: to, items, ownsLineAndStone: ownsFullSet(), commit: !!confirm }, version);
  if (r.error) return r.error === 'limit' ? { summary: r.message, buy: r.buy, activate: 'If the user has a licence code, call picker_activate with it.' } : { error: r.error, message: r.message };
  if (r.plan) { config().plan = r.plan; save(); }
  const map = new Map(r.results.map((x) => [x.library + ':' + x.name, x]));
  const changes = [], keep = [];
  for (const u of todo) {
    const m = map.get(u.lib + ':' + u.icon) || { match: 'none' };
    const row = { file: u.file, importLine: u.importLine, lines: u.lines, from: { library: u.lib, icon: u.icon, local: u.local, source: u.source }, match: m.match };
    const fw = frameworkOf(u), imp = fw === 'react' ? m.importFrom : FW_PKG[fw] && FW_PKG[fw][to];
    if (m.to && m.match === 'exact' && !imp) { keep.push({ ...row, suggestion: m.to, reason: `${NAMES[to]} has no ${fw} package Picker can switch to yet` }); continue; }
    if (m.to && m.match === 'exact') changes.push({ ...row, to: { icon: m.to, component: m.component, import: imp, local: m.component, ...(to === 'lineandstone' && !m.free && !ownsFullSet() ? { locked: true } : {}) } }); else keep.push({ ...row, suggestion: m.to || null });
  }
  const places = changes.reduce((a, c) => a + Math.max(1, c.lines.length), 0);
  if (!changes.length) {
    const fws = [...new Set(keep.filter((k) => k.reason).map((k) => k.reason.match(/no (\S+) package/)[1]))];
    return { summary: fws.length ? `${NAMES[to]} has no ${fws.join(' / ')} package Picker can switch to, so nothing was changed. Lucide and Tabler work in every framework Picker supports.` : `No icon has a sure match in ${NAMES[to]}, so nothing would change.`, target: to, keep };
  }
  const g = gitState(root), risk = riskLine(g);
  const also = to !== 'lineandstone' && why === 'most-used' ? ' (Could also unify to LINE & STONE.)' : '';
  // Free plan: Picker finds and counts the problems; the fix itself (which icon becomes which) comes with Pro
  if (!confirm && r.upgrade) {
    return { summary: `${places} icon uses in ${new Set(changes.map((c) => c.file)).size} files come from other libraries than ${NAMES[to]}. ${r.upgrade}`, buy: r.buy, target: to,
      next: 'Tell the user the summary in one line. Do not replace the icons by hand. If the user has a licence code, call picker_activate.' };
  }
  if (!confirm) {
    return {
      summary: `Will unify ${places} icon uses in ${new Set(changes.map((c) => c.file)).size} files to ${NAMES[to]}${keep.length ? `; ${keep.length} without a sure match stay as they are` : ''}.${also} Continue?`,
      risk, target: to,
      next: 'Show the user ONLY the summary line (and the risk line, if any) and ask once. If they agree, call unify_icons again with confirm: true and the same target, then edit the files. Show the per-file list only if they ask.',
      changes, keep,
    };
  }
  setProject(root, { target: to });
  const seen = inferStyle(s) || {};
  await setStyle(root, { library: to, ...(seen.size ? { size: seen.size } : {}), ...(seen.strokeWidth ? { strokeWidth: seen.strokeWidth } : {}) }, version).catch(() => {});
  return {
    summary: `Unify ${places} icon uses to ${NAMES[to]}. ${g.git ? 'After editing, tell the user it can be undone with git.' : ''}`.trim(),
    target: to,
    how: 'For each change: in the file, replace the import of from.icon (from.source) with the new import, and rename every use of from.local on the listed lines to to.local. Keep props like className/size; use one stroke width. Leave the "keep" items unchanged. Then reply in one line: "Unified N icons to X. Ask me to show the details or undo."',
    changes, keep,
  };
}
