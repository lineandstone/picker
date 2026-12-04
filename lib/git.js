// Is the project safe to change? Checks Git on this computer only.
import { execFileSync } from 'node:child_process';
export function gitState(root) {
  try {
    execFileSync('git', ['-C', root, 'rev-parse', '--is-inside-work-tree'], { stdio: ['ignore', 'pipe', 'ignore'] });
  } catch { return { git: false, risk: 'no-git' }; }
  try {
    const out = execFileSync('git', ['-C', root, 'status', '--porcelain'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const changed = out.split('\n').filter(Boolean).length;
    return changed ? { git: true, risk: 'uncommitted', changedFiles: changed } : { git: true, risk: null };
  } catch { return { git: true, risk: null }; }
}
// One sentence, only when there is a real risk (spec §2.1).
export function riskLine(g) {
  if (g.risk === 'no-git') return 'This project has no version history, so changes are hard to undo. Offer to back it up first (copy the folder, or git init and commit), then continue.';
  if (g.risk === 'uncommitted') return 'There are uncommitted changes. Suggest committing once first so the icon changes can be undone on their own; continue if the user says so.';
  return null;
}
