// End-of-task hooks: one `check` command, answered in the shape each AI app expects.
// Each app runs it on this computer when the AI finishes; Picker stays silent unless something needs saying.
//   Claude Code  ~/.claude/settings.json   hooks.Stop        stdin cwd, stop_hook_active   exit 2 + stderr: the AI reads it
//   Codex        ~/.codex/hooks.json       hooks.Stop        stdin cwd, turn_id            exit 2 + stderr (same as Claude Code)
//   Gemini CLI   ~/.gemini/settings.json   hooks.AfterAgent  stdin cwd, stop_hook_active   exit 2 + stderr: sent back as a prompt
//   Cursor       ~/.cursor/hooks.json      hooks.stop        stdin workspace_roots         stdout {followup_message}
//   Devin/Windsurf ~/.config/devin/config.json hooks.Stop    env DEVIN_PROJECT_DIR         stdout {decision:block, reason}
//   VS Code Copilot ~/.copilot/hooks/*.json hooks.agentStop  stdin cwd                     stdout {decision:block, reason}
// Cline has no command hooks, so there the AI calls check_ui itself.
export function hostOf(input = {}, env = {}) {
  const e = input.hook_event_name || '';
  if (e === 'stop' || input.cursor_version) return 'cursor';
  if (e === 'AfterAgent') return 'gemini';
  if (e === 'agentStop') return 'copilot';
  if (env.DEVIN_PROJECT_DIR) return 'devin';
  if (e === 'Stop') return input.turn_id ? 'codex' : 'claude-code';
  return null; // run by hand
}

export function hookReply(host, text) {
  if (host === 'cursor') return { code: 0, stdout: JSON.stringify({ followup_message: text }) };
  if (host === 'devin' || host === 'copilot') return { code: 0, stdout: JSON.stringify({ decision: 'block', reason: text }) };
  if (host) return { code: 2, stderr: text }; // Claude Code, Codex, Gemini CLI
  return { code: 0, stdout: text }; // by hand: just print it
}
