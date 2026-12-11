// Build a classic-script copy of lib/spec.js for the web tool (window.PickerSpec), so the page and Node share one writer.
import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync(new URL('../lib/spec.js', import.meta.url), 'utf8');
const names = [...src.matchAll(/^export (?:const|function) ([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
const body = src.replace(/^export (const|function) /gm, '$1 ');
writeFileSync(process.argv[2], `// Generated from picker lib/spec.js by scripts/spec-browser.mjs. Do not edit here.\nwindow.PickerSpec = (function () {\n${body}\nreturn { ${names.join(', ')} };\n})();\n`);
console.log('wrote', process.argv[2], names.length, 'exports');
