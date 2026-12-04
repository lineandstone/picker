// Local scan finds every icon import, its library, file and lines; unify picks a sensible target.
import assert from 'node:assert/strict';
import { scanProject, libraryOf } from '../lib/scan.js';
const root = new URL('./fixture', import.meta.url).pathname;
const s = scanProject(root);
const key = (u) => `${u.file}:${u.lib}:${u.icon}:${u.local}:${u.importLine}:${u.lines.join(',')}`;
assert.deepEqual(s.uses.map(key).sort(), [
  'src/Header.tsx:heroicons:Bars3Icon:Bars3Icon:2:7',
  'src/Header.tsx:lucide:Search:Search:1:8',
  'src/Header.tsx:lucide:X:Close:1:9',
  'src/Settings.tsx:lucide:Search:Search:6:13',
  'src/Settings.tsx:material:Delete:DeleteIcon:5:12',
  'src/Settings.tsx:tabler:IconSettings:IconSettings:1:10',
  'src/Settings.tsx:tabler:IconTrash:IconTrash:1:11',
]);
assert.equal(s.mixed, true);
assert.equal(s.libraries[0].library, 'lucide');
for (const [src, lib] of [['react-icons/hi2', 'heroicons'], ['@phosphor-icons/react', 'phosphor'], ['react-feather', 'feather'], ['@heroicons/vue/20/solid', 'heroicons'], ['lucide-vue-next', 'lucide'], ['react', null]]) assert.equal(libraryOf(src), lib, src);
console.log('scan OK', JSON.stringify(s.libraries));
