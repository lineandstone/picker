// Behind a proxy (a cloud coding session, a company network) Node's fetch ignores HTTPS_PROXY unless
// NODE_USE_ENV_PROXY=1 is set when Node starts (Node 22.21+ / 24.5+). Picker sets it and starts itself again,
// so colours and the project style can still be checked there. Imported first by bin/server.js.
import { spawnSync } from 'node:child_process';

const proxy = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
const [maj, min] = process.versions.node.split('.').map(Number);
const supported = maj > 24 || (maj === 24 && min >= 5) || (maj === 22 && min >= 21) || maj === 23;
if (proxy && supported && !process.env.NODE_USE_ENV_PROXY && !process.env.PICKER_NO_PROXY_RESTART) {
  const r = spawnSync(process.execPath, [...process.execArgv, '--no-warnings=ExperimentalWarning', ...process.argv.slice(1)], {
    stdio: 'inherit', env: { ...process.env, NODE_USE_ENV_PROXY: '1', PICKER_NO_PROXY_RESTART: '1' },
  });
  process.exit(r.status ?? (r.signal ? 1 : 0));
}
