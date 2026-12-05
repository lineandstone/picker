// Design tokens: extraction, near-duplicates, plan to LINE & STONE and to the project's own values, apply.
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { extract, scanTokens, plan, auditTokens, unifyTokens, deltaE, parseColor } from '../lib/tokens.js';

const fx = new URL('./fixture-tokens', import.meta.url).pathname;
// extraction skips anchors, private fields, SVG art and prose
const js = readFileSync(join(fx, 'src/App.jsx'), 'utf8'), found = extract(js, 'App.jsx').map((u) => u.raw);
for (const no of ['#add', '#fade', '#000']) assert.ok(!found.includes(no), `should skip ${no}`);
assert.equal(found.filter((r) => r === 'rounded').length, 0, 'prose "rounded" is not a class');
assert.ok(found.includes('rounded-xl') && found.includes('px-2.5') && found.includes('p-[10px]'));
assert.ok(deltaE(parseColor('#e5e7eb'), parseColor('#e4e4e7')) < 6);
assert.deepEqual(parseColor('hsl(0, 100%, 50%)'), { r: 255, g: 0, b: 0, a: 1 });

const a = auditTokens({ path: fx });
assert.equal(a.colours.nearDuplicates.length, 1);
assert.match(a.summary, /off the 4px grid/);

const s = scanTokens(fx), ls = plan(s.uses, 'lineandstone');
const to = (from) => ls.changes.find((c) => c.from === from)?.to;
assert.equal(to('#E5E7EB'), '#E2D5C0', 'border grey -> line, case kept');
assert.equal(to('#111827'), '#2a1f18', 'text -> ink');
assert.equal(to('rgba(0,0,0,0.05)'), 'rgba(42, 31, 24, 0.05)', 'alpha kept');
assert.equal(to('rounded-xl'), 'rounded-[10px]');
assert.equal(to('0.625rem'), '0.75rem');
assert.ok(ls.kept.some((k) => k.value === '#3b82f6'), 'blue has no close token and stays');

const pj = plan(s.uses, 'project');
assert.equal(pj.changes.find((c) => c.from === '#e4e4e7')?.to, '#e5e7eb');
assert.ok(!pj.changes.some((c) => c.kind === 'color' && c.from === '#3b82f6'));

// apply on a copy
const dir = mkdtempSync(join(tmpdir(), 'tok-')); cpSync(fx, dir, { recursive: true });
const r = unifyTokens({ path: dir, target: 'lineandstone', confirm: true });
assert.equal(r.files.length, 2);
const css = readFileSync(join(dir, 'src/app.css'), 'utf8');
assert.match(css, /border-radius: 10px; padding: 16px 0\.75rem/);
assert.equal(unifyTokens({ path: dir, target: 'lineandstone' }).changes || 0, 0, 'second run has nothing left');
rmSync(dir, { recursive: true });
// exam: an AI-written settings screen (see test/token-exams/settings). Checked against the before/after render.
const ex = new URL('./token-exams/settings', import.meta.url).pathname, ep = plan(scanTokens(ex).uses, 'lineandstone', { primary: true });
const tok = (from) => ep.changes.find((c) => c.from === from)?.token;
assert.equal(tok('#f9fafb'), 'paper', 'page background');
assert.equal(tok('#ffffff'), 'panel', 'cards stay lighter than the page');
assert.equal(tok('#eef2ff'), 'stone', 'tinted banner stays visible on a card');
assert.equal(tok('#d4d4d8'), 'line', 'an off toggle stays visible');
assert.equal(tok('#4f46e5'), 'seal-vermilion', 'brand colour moves to the accent');
assert.ok(ep.kept.some((k) => k.value === '#ef4444') && ep.kept.some((k) => k.value === '#fecaca'), 'danger red and its tint stay apart from the brand colour');
// exam: purposes. A project with a teal brand, an orange second colour and its own status colours; an AI-written
// screen that ignored them. Intended colours stay; only real slips are reported, each with the project's colour.
import('../lib/tokens.js').then(({ readPalette, checkColours }) => {
  const px = new URL('./token-exams/purpose', import.meta.url).pathname, all = scanTokens(px).uses;
  const pal = readPalette(all.filter((u) => u.file.endsWith('.css')));
  const by = Object.fromEntries(pal.filter((p) => p.purpose).map((p) => [p.purpose, p.value]));
  assert.deepEqual(by, { brand: '#0f766e', 'brand-2': '#ea580c', success: '#15803d', danger: '#be123c', warning: '#b45309' });
  const got = Object.fromEntries(checkColours(all.filter((u) => u.file.endsWith('.jsx')), pal).map((i) => [i.found, [i.problem, i.want || null]]));
  assert.deepEqual(got, { '#0d9488': ['purpose', '#0f766e'], '#ef4444': ['purpose', '#be123c'], '#16a34a': ['purpose', '#15803d'], '#7c3aed': ['new', null], '#78716d': ['near-copy', '#78716c'] });
  // more scenarios: a dark-first app, and an admin with many deliberate status colours
  const slips = (name) => { const all = scanTokens(new URL(`./token-exams/${name}`, import.meta.url).pathname).uses; return checkColours(all.filter((u) => u.file.endsWith('.jsx')), readPalette(all.filter((u) => !u.file.endsWith('.jsx')))).map((i) => i.found).sort(); };
  assert.deepEqual(slips('dark-first'), ['#0b0b0b', '#84cc16', '#ef4444'], 'play button colour learned from its class');
  assert.deepEqual(slips('admin-status'), ['#2564eb', '#eab308'], 'correct status colours are not flagged');
  assert.deepEqual(slips('tailwind-dark'), ['#0c1121', '#ef4444']);
  console.log('tokens ok');
});
