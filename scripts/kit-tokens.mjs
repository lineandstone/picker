// Build the DTCG token files and DESIGN.md that go inside a paid style kit download (release 1.1.0 onward).
// Usage: node scripts/kit-tokens.mjs <folder with the kit zip> <kit id> <out folder>
// Uses the same code as save_style, so the kit's files match what Picker writes into a project.
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildSpec, dtcg, designMd } from '../lib/design.js';
import { openZip } from '../lib/locate.js';

const [dir, id, out] = process.argv.slice(2);
const zip = readdirSync(dir).find((n) => n.includes(`-${id}-kit-`));
const z = openZip(join(dir, zip)), entry = [...z.entries.keys()].find((n) => n.endsWith(`picker/lineandstone-${id}.json`));
const kit = JSON.parse(z.read(entry));
const write = (f, t) => { mkdirSync(join(out, f, '..'), { recursive: true }); writeFileSync(join(out, f), t); };
const files = (s, pre) => {
  write(`${pre}tokens.json`, JSON.stringify(dtcg(s), null, 2) + '\n');
  if (s.dark) write(`${pre}tokens.dark.json`, JSON.stringify(dtcg(s, 'dark'), null, 2) + '\n');
};
const s = buildSpec({ kit: id, _dirs: [dir] });
if (s.error || !s.kit?.full) { console.error('kit not read', id, s.error); process.exit(1); }
files(s, 'tokens/');
write('DESIGN.md', designMd(s, [...(s.dark ? ['tokens/tokens.dark.json'] : []), `web/lineandstone-${id}.css`, `web/lineandstone-${id}.tailwind.js`, 'mobile/ (SwiftUI and Compose)']).replace('design/tokens.json', 'tokens/tokens.json'));
// Mono has several colour pairs: one token set per pair
for (const p of kit.pairs || []) {
  const colours = Object.fromEntries(Object.keys(p.light || {}).map((n) => [n, { light: p.light[n], dark: p.dark?.[n] }]));
  files(buildSpec({ kit: id, colours, _dirs: [dir] }), `tokens/pairs/${p.id}/`);
}
console.log(id, 'roles', Object.keys(s.colours).length, 'dark', s.dark, 'pairs', (kit.pairs || []).length);
