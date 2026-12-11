// Write Theme.swift / Theme.kt for one test case, so CI can compile them on a real Mac (Xcode) and with the Android SDK.
// usage: node scripts/native-themes.mjs <case 0..n> <outdir>   (prints the number of cases with no args)
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildSpec } from '../lib/design.js';
import { forPlatform, swift, compose } from '../lib/spec.js';
const CASES = [
  () => buildSpec({ name: 'Free Celadon', date: false, kit: 'celadon' }),
  () => { const s = buildSpec({ name: 'Own', date: false, kit: 'celadon', control_height: 40, type: { heading_font: 'Fraunces', body_font: 'Inter' } }); s.radius.map.button = 'full'; s.radius.map.tag = 'small'; s.type.heading_weight = 500; return s; },
  () => { const s = buildSpec({ name: 'Flat', date: false, kit: 'mono' }); s.shadow = { sm: 'none', md: 'none' }; s.type.heading_weight = 700; return s; },
  () => { const s = buildSpec({ name: 'Dark', date: false, kit: 'aura' }); s.dark = true; for (const c of Object.values(s.colours)) c.dark = '#1A1B1E'; return s; },
];
const [, , n, out] = process.argv;
if (n === undefined) { console.log(CASES.length); process.exit(0); }
const s = CASES[+n]();
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/Theme.swift`, swift(forPlatform(s, 'ios')));
writeFileSync(`${out}/Theme.kt`, compose(forPlatform(s, 'android')));
console.log('case', n, s.name, 'dark:', !!s.dark);
