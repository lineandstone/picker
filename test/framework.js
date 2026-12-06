// Vue / React Native files must get their own framework's package, never a React import.
// Needs picker-api/test/local-server.js with TEST_PLAN=pro (fixing is Pro); PICKER_API points to it.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
const T = mkdtempSync(join(tmpdir(), 'fw-')); mkdirSync(join(T, 'src'));
writeFileSync(join(T, 'src/A.vue'), `<script setup>\nimport { Home, Search } from 'lucide-vue-next'\nimport { IconBell } from '@tabler/icons-vue'\n</script>\n<template><Home /><Search /><IconBell /></template>\n`);
writeFileSync(join(T, 'src/B.tsx'), `import { Bell } from 'lucide-react-native'\nimport { IconUser } from '@tabler/icons-react-native'\nexport const B = () => <><Bell /><IconUser /></>\n`);
Object.assign(process.env, { PICKER_API: process.env.PICKER_API || 'http://127.0.0.1:8799', PICKER_CONFIG_DIR: join(T, 'cfg'), HOME: T, PICKER_LICENSE: 'TEST-CODE-0001' });
const { unify } = await import('../lib/unify.js');
const imp = (r) => Object.fromEntries(r.changes.map((c) => [c.file + ':' + c.from.icon, c.to.import]));
let r = await unify({ path: T, target: 'lucide' }, 'test');
assert.deepEqual(imp(r), { 'src/A.vue:IconBell': 'lucide-vue-next', 'src/B.tsx:IconUser': 'lucide-react-native' });
r = await unify({ path: T, target: 'tabler' }, 'test');
assert.equal(imp(r)['src/B.tsx:Bell'], '@tabler/icons-react-native'); assert.equal(imp(r)['src/A.vue:Home'], '@tabler/icons-vue');
r = await unify({ path: T, target: 'material' }, 'test');
assert.match(r.summary, /no vue \/ react-native package/); assert.ok(!r.changes);
console.log('framework OK');
