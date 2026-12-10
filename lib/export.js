// Picker 2.0: write LINE & STONE icons into the project in the form each platform uses
// (SVG files, React or Vue components, an iOS asset catalog, Android vector drawables). Local only.
import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { getIcon } from './catalog.js';
import { workspaceApps } from './design.js';

const cap = (w) => w[0].toUpperCase() + w.slice(1);
const comp = (n) => 'Ls' + n.split('-').map(cap).join('');
const inner = (svg) => svg.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');

// SVG shapes to Android path data (the icons are strokes on a 24 grid)
const num = (x) => Number(x || 0);
function shapes(svg) {
  const out = [];
  for (const m of svg.matchAll(/<(path|circle|ellipse|line|rect|polyline|polygon)\b([^>]*)\/?>/g)) {
    const at = Object.fromEntries([...m[2].matchAll(/([\w-]+)="([^"]*)"/g)].map((x) => [x[1], x[2]]));
    let d = null;
    if (m[1] === 'path') d = at.d;
    else if (m[1] === 'circle' || m[1] === 'ellipse') { const cx = num(at.cx), cy = num(at.cy), rx = num(at.r ?? at.rx), ry = num(at.r ?? at.ry); d = `M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${rx * 2},0a${rx},${ry} 0 1,0 ${-rx * 2},0`; }
    else if (m[1] === 'line') d = `M${num(at.x1)},${num(at.y1)}L${num(at.x2)},${num(at.y2)}`;
    else if (m[1] === 'rect') { const x = num(at.x), y = num(at.y), w = num(at.width), h = num(at.height), r = Math.min(num(at.rx ?? at.ry), w / 2, h / 2); d = r ? `M${x + r},${y}H${x + w - r}A${r},${r} 0 0 1 ${x + w},${y + r}V${y + h - r}A${r},${r} 0 0 1 ${x + w - r},${y + h}H${x + r}A${r},${r} 0 0 1 ${x},${y + h - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z` : `M${x},${y}H${x + w}V${y + h}H${x}Z`; }
    else { const p = (at.points || '').trim().split(/[\s,]+/).map(Number); d = 'M' + p.reduce((a, v, i) => a + (i % 2 ? `,${v}` : `${i ? 'L' : ''}${v}`), '') + (m[1] === 'polygon' ? 'Z' : ''); }
    if (d) out.push({ d, fill: at.fill && at.fill !== 'none' ? at.fill : null });
  }
  return out;
}
function androidVector(svg, stroke, size) {
  const p = shapes(svg).map((s) => `    <path\n        android:pathData="${s.d}"\n        ${s.fill ? 'android:fillColor="@android:color/black"' : 'android:fillColor="#00000000"\n        android:strokeColor="@android:color/black"\n        android:strokeWidth="' + stroke + '"\n        android:strokeLineCap="round"\n        android:strokeLineJoin="round"'} />`);
  return `<?xml version="1.0" encoding="utf-8"?>\n<!-- LINE & STONE icon, written by Picker. Tint it with the text colour. -->\n<vector xmlns:android="http://schemas.android.com/apk/res/android"\n    android:width="${size}dp" android:height="${size}dp"\n    android:viewportWidth="24" android:viewportHeight="24">\n${p.join('\n')}\n</vector>\n`;
}

export function exportIcons({ names = [], platform = 'svg', dir, strokeWidth = 1.5, size = 24, path } = {}) {
  const root = resolve(path || process.cwd());
  const list = [...new Set((Array.isArray(names) ? names : String(names).split(/[,\n]/)).map((n) => String(n).trim().toLowerCase().replace(/\s+/g, '-')).filter(Boolean))].slice(0, 400);
  if (!list.length) return { error: 'Give the icon names to export (from search_icons or map_icons).' };
  const P = String(platform).toLowerCase(), W = String(strokeWidth);
  // at a monorepo root there is no single src/ folder: ask which app the components belong to
  if (!dir && ['react', 'vue'].includes(P)) { const apps = workspaceApps(root); if (apps.length) return { ask: `This is a monorepo (${apps.join(', ')}). Which app should the icon components go in?`, next: 'Ask the user once, then call export_icons again with path set to that app folder (or dir set to a shared package\'s folder).' }; }
  const where = resolve(root, dir || { svg: 'design/icons', react: 'src/components/icons', vue: 'src/components/icons', ios: 'LineAndStoneIcons.xcassets', android: 'app/src/main/res/drawable' }[P] || 'design/icons');
  if (!['svg', 'react', 'vue', 'ios', 'android'].includes(P)) return { error: 'platform must be svg, react, vue, ios or android.' };
  const done = [], skipped = [], credits = new Set();
  mkdirSync(where, { recursive: true });
  for (const n of list) {
    const r = getIcon({ name: n, strokeWidth: W, format: 'svg', size: 24 });
    if (r.error || r.status === 'locked' || !r.svg) { skipped.push({ name: n, why: r.status === 'locked' ? 'in the paid set (put the LINE & STONE download in Downloads to unlock)' : r.error || 'not found' }); continue; }
    if (r.credit) credits.add(r.credit);
    const svg = r.svg.replace(/width="[^"]*"\s*/, '').replace(/height="[^"]*"\s*/, ''), C = comp(r.name);
    if (P === 'svg') writeFileSync(join(where, `${r.name}.svg`), svg + '\n');
    else if (P === 'react') writeFileSync(join(where, `${C}.tsx`), `// LINE & STONE icon "${r.title}", written by Picker. Colour follows the text (currentColor).\nimport type { SVGProps } from 'react';\n\nexport function ${C}({ size = ${size}, strokeWidth = ${W}, ...props }: SVGProps<SVGSVGElement> & { size?: number | string; strokeWidth?: number | string }) {\n  return (\n    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden={props['aria-label'] ? undefined : true} {...props}>\n      ${inner(svg).replace(/stroke-width="[^"]*"/g, '').replace(/([a-z])-([a-z])(?=[a-z-]*=)/g, (_, a, b) => a + b.toUpperCase())}\n    </svg>\n  );\n}\n`);
    else if (P === 'vue') writeFileSync(join(where, `${C}.vue`), `<!-- LINE & STONE icon "${r.title}", written by Picker. Colour follows the text (currentColor). -->\n<script setup lang="ts">\nwithDefaults(defineProps<{ size?: number | string; strokeWidth?: number | string }>(), { size: ${size}, strokeWidth: ${W} });\n</script>\n\n<template>\n  <svg xmlns="http://www.w3.org/2000/svg" :width="size" :height="size" viewBox="0 0 24 24" fill="none" stroke="currentColor" :stroke-width="strokeWidth" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\n    ${inner(svg).replace(/stroke-width="[^"]*"/g, '')}\n  </svg>\n</template>\n`);
    else if (P === 'ios') {
      const set = join(where, `ls-${r.name}.imageset`); mkdirSync(set, { recursive: true });
      writeFileSync(join(set, `ls-${r.name}.svg`), svg + '\n');
      writeFileSync(join(set, 'Contents.json'), JSON.stringify({ images: [{ filename: `ls-${r.name}.svg`, idiom: 'universal' }], info: { author: 'xcode', version: 1 }, properties: { 'preserves-vector-representation': true, 'template-rendering-intent': 'template' } }, null, 2) + '\n');
    } else writeFileSync(join(where, `ic_ls_${r.name.replace(/-/g, '_')}.xml`), androidVector(svg, W, size));
    done.push(r.name);
  }
  if (P === 'react' || P === 'vue') { const idx = join(where, 'index.ts'), prev = existsSync(idx) ? readFileSync(idx, 'utf8') : ''; const add = done.map((n) => `export { ${P === 'react' ? comp(n) : `default as ${comp(n)}`} } from './${comp(n)}${P === 'vue' ? '.vue' : ''}';`).filter((l) => !prev.includes(l)); if (add.length) writeFileSync(idx, prev + add.join('\n') + '\n'); }
  if (P === 'ios' && !existsSync(join(where, 'Contents.json'))) writeFileSync(join(where, 'Contents.json'), JSON.stringify({ info: { author: 'xcode', version: 1 } }, null, 2) + '\n');
  const use = { svg: 'Inline or <img> them; colour follows currentColor when inlined.', react: `import { ${done[0] ? comp(done[0]) : 'LsIcon'} } from '<this folder>'; size and strokeWidth are props.`, vue: 'Import the .vue component; size and stroke-width are props.', ios: `Add the asset catalog to the app target, then Image("ls-${done[0] || 'name'}").renderingMode(.template).foregroundStyle(...) at the spec's icon size.`, android: `Use painterResource(R.drawable.ic_ls_${(done[0] || 'name').replace(/-/g, '_')}) with Icon(..., tint = ...).` }[P];
  return { summary: `Wrote ${done.length} LINE & STONE icon${done.length === 1 ? '' : 's'} as ${P} to ${where}${skipped.length ? `; ${skipped.length} not written` : ''}.`, folder: where, written: done, skipped: skipped.length ? skipped : undefined, use, credit: credits.size ? [...credits] : undefined,
    next: 'Tell the user in one line. Then replace the icons in the code with these, at the spec\'s icon size and stroke.' + (credits.size ? ' Free icons need the credit line in the README or credits.' : '') };
}
