// Project style spec: read from code -> preview -> user changes one thing -> confirm -> check -> fix.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { proposeStyle, confirmStyle, checkStyle, fixStyle } from '../lib/spec.js';

const copy = (name) => { const d = mkdtempSync(join(tmpdir(), 'spec-')); cpSync(new URL(`./token-exams/${name}`, import.meta.url).pathname, d, { recursive: true }); return d; };

// a project with its own palette: Picker keeps it, it does not impose ours
const p = copy('purpose');
const r = proposeStyle({ path: p }), col = (n) => r.spec.assets.find((a) => a.asset_type === 'color' && a.purpose === n)?.value;
assert.equal(col('brand'), '#0f766e'); assert.equal(col('brand-2'), '#ea580c'); assert.equal(col('danger'), '#be123c');
assert.ok(existsSync(join(p, '.picker/preview.html')) && readFileSync(join(p, '.picker/preview.html'), 'utf8').includes('#0f766e'), 'preview is a screen in the project colours');
const r2 = proposeStyle({ path: p, changes: { 'radius.button': 10 } });
assert.equal(r2.spec.assets.find((a) => a.asset_type === 'radius').components.button, 10);
confirmStyle({ path: p });
assert.match(readFileSync(join(p, 'CLAUDE.md'), 'utf8'), /picker:style/);
assert.match(readFileSync(join(p, '.picker/STYLE.md'), 'utf8'), /danger: #be123c/);
const c = checkStyle({ path: p });
assert.equal(c.issues.length, 5); assert.equal(c.issues.filter((i) => !i.fix).length, 1, 'the new purple is asked about, not changed');
fixStyle({ path: p });
assert.equal(checkStyle({ path: p }).issues.length, 1);
assert.match(readFileSync(join(p, 'src/NewOrder.jsx'), 'utf8'), /#7c3aed/, 'unknown colour untouched');

// a project whose colours have no names: brand is the most-used saturated colour; spacing on 4px
const s = copy('settings'), rs = proposeStyle({ path: s });
assert.equal(rs.spec.assets.find((a) => a.purpose === 'brand').value, '#4f46e5');
assert.equal(rs.spec.assets.find((a) => a.asset_type === 'spacing').grid, 4);
assert.deepEqual(rs.spec.assets.find((a) => a.asset_type === 'radius').components, { card: 12, button: 8, input: 6 });

// Tailwind config palette with shades, and a dark theme kept apart
const t = copy('tailwind-dark'), rt = proposeStyle({ path: t });
assert.ok(rt.spec.assets.some((a) => a.name === 'brand-shade' && a.value === '#6d28d9'));
assert.ok(rt.spec.assets.some((a) => a.mode === 'dark'));
for (const d of [p, s, t]) rmSync(d, { recursive: true });
console.log('spec ok');
