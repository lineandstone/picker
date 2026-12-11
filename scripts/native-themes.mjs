// Write Theme.swift / Theme.kt for one test case, so CI can compile them on a real Mac (Xcode) and with the Android SDK.
// usage: node scripts/native-themes.mjs <case 0..n> <outdir>   (prints the number of cases with no args)
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildSpec } from '../lib/design.js';
import { forPlatform, swift, compose, mix } from '../lib/spec.js';
const CASES = [
  () => buildSpec({ name: 'Free Celadon', date: false, kit: 'celadon' }),
  () => { const s = buildSpec({ name: 'Own', date: false, kit: 'celadon', control_height: 40, type: { heading_font: 'Fraunces', body_font: 'Inter' } }); s.radius.map.button = 'full'; s.radius.map.tag = 'small'; s.type.heading_weight = 500; return s; },
  () => { const s = buildSpec({ name: 'Flat', date: false, kit: 'mono' }); s.shadow = { sm: 'none', md: 'none' }; s.type.heading_weight = 700; return s; },
  () => { const s = buildSpec({ name: 'Dark', date: false, kit: 'aura' }); s.dark = true;
    const D = { surface: '#15161A', 'surface-shade': '#1E2026', 'surface-raised': '#272A31', border: '#343843', text: '#ECEDF2', 'text-muted': '#A3A6B4', 'on-brand': '#14101A', 'on-brand-2': '#0E1418', success: '#4ADE80', warning: '#FACC15', danger: '#F87171', info: '#60A5FA' };
    for (const [n, c] of Object.entries(s.colours)) c.dark = D[n] || mix(c.light, '#FFFFFF', 0.3); return s; },
];
const [, , n, out] = process.argv;
if (n === undefined) { console.log(CASES.length); process.exit(0); }
const s = CASES[+n]();
mkdirSync(out, { recursive: true });
writeFileSync(`${out}/Theme.swift`, swift(forPlatform(s, 'ios')));
writeFileSync(`${out}/Theme.kt`, compose(forPlatform(s, 'android')));
// Mode.kt: picks LightColors or DarkColors for the sample screen (DarkColors only exists when the spec has dark values)
const R = ['brand', 'onBrand', 'brand2', 'onBrand2', 'text', 'textMuted', 'surface', 'surfaceShade', 'border', 'success', 'warning', 'danger', 'info'];
const p = (o) => `P(${R.map((r) => `${o}.${r}`).join(', ')})`;
writeFileSync(`${out}/Mode.kt`, `package design\n\nfun palette(dark: Boolean): P = ${s.dark ? `if (dark) ${p('DarkColors')} else ` : ''}${p('LightColors')}\n`);
console.log('case', n, s.name, 'dark:', !!s.dark);
