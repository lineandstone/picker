// What the buttons on the before/after page do (lib/live.js serves the page). Each click takes effect at once and can
// be undone from the same page: keep a place (an allowed exception in the project style), change a place (Pro: to
// the value Picker suggests, never to a value the page sends), undo a change, fix every place (Pro).
// The assistant hears about clicks on its next Picker call (takeNotes), so it never works from an old picture.
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { begin, end, busy, undo, track } from './undo.js';
import { log } from './timeline.js';
import { ignore } from './report.js';
import { decide, placeKey } from './live.js';
import { config } from './config.js';

const BUY = 'https://lineandstoneco.com/picker/?utm_source=picker&utm_medium=report';
const WORD = { color: 'colour', radius: 'corner', spacing: 'spacing', font: 'text size', icon: 'icon' };
const notes = [];
export const takeNotes = () => notes.splice(0);
const note = (s) => { notes.push(s); if (notes.length > 20) notes.shift(); };
const BUSY = { ok: false, error: 'busy', status: 409, summary: 'Picker is busy with another change. Try again in a moment.' };
const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

// the place as the engine sees it now (so a stale page cannot change the wrong thing)
function current(eng, root, { file, line, value }) {
  const r = eng.checkStyle({ path: root, files: [file] });
  const v = String(value ?? '').toLowerCase();
  return ((r.report && r.report.review) || []).find((i) => i.file === file && +i.line === +line && String(i.value).toLowerCase() === v) || null;
}

export function actions({ engine, fixAll }) {
  return {
    async decide(root, b) {
      const { file, line, kind, value, choice } = b || {};
      if (!file || !line || value == null || !['keep', 'change'].includes(choice)) return { ok: false, error: 'bad-request', status: 400, summary: 'Which place, and keep or change, was not given.' };
      if (kind === 'icon') return { ok: false, error: 'ask-assistant', say: `Picker, ${choice === 'keep' ? 'keep' : 'change'} the icon in ${file} line ${line}`, summary: 'Icons are changed by your assistant. Copy this line to it.' };
      let eng; try { eng = await engine(); } catch { return { ok: false, error: 'offline', summary: 'Picker could not reach its server, so nothing was changed.' }; }
      const place = current(eng, root, { file, line, value });
      if (!place) return { ok: false, error: 'moved', status: 409, summary: 'This place has changed since the check, so nothing was done. Run the check again.' };
      const key = placeKey({ file, line, value }), w = WORD[place.kind] || place.kind;
      if (busy()) return BUSY;
      try { ignore(root, ['decisions.json']); } catch {}
      if (choice === 'keep') {
        begin(root, 'keep', `kept ${value} in ${file}`); let r, id;
        try { r = eng.allowPlace({ path: root, file, value: place.value, kind: place.kind }); } finally { id = end(`kept ${value} in ${file}`); }
        if (!r || !r.ok) return { ok: false, error: r && r.error || 'failed', summary: (r && r.summary) || 'Nothing was changed.' };
        try { appendFileSync(join(root, '.picker', 'CHANGES.md'), `\n## ${stamp()} · Kept on purpose\n- ${file}:${line} ${place.value} (allowed in the project style)\n`); } catch {}
        try { log(root, 'learn', { tool: 'page', places: 1, by_kind: { [place.kind]: 1 }, one: true, kept: 1 }); } catch {}
        decide(root, key, { state: 'kept', undo_id: id });
        note(`On the before/after page the user kept the ${w} ${place.value} in ${file} line ${line}; Picker will not report it again.`);
        return { ok: true, state: 'kept', undo_id: id, summary: `Kept. Picker will not report ${place.value} in ${file} again.` };
      }
      // change: Pro, to Picker's own suggestion
      const plan = config().plan || 'free';
      if (plan === 'free') return { ok: false, error: 'pro', url: BUY, summary: 'Changing places for you is part of Picker Pro.' };
      if (!place.suggest) return { ok: false, error: 'no-suggestion', summary: 'Picker has no value from your style to put here. Keep it, or ask your assistant.' };
      const abs = join(root, file); let text; try { text = readFileSync(abs, 'utf8'); } catch { return { ok: false, error: 'moved', status: 409, summary: 'This file is gone or cannot be read. Nothing was changed.' }; }
      const nl = text.includes('\r\n') ? '\r\n' : '\n', lines = text.split(nl), cur = lines[line - 1] ?? '';
      const at = cur.toLowerCase().indexOf(String(place.value).toLowerCase());
      if (at < 0) return { ok: false, error: 'moved', status: 409, summary: 'This line has changed since the check, so nothing was done. Run the check again.' };
      const from = cur.slice(at, at + String(place.value).length);
      lines[line - 1] = cur.slice(0, at) + place.suggest + cur.slice(at + from.length);
      begin(root, 'fix_style', `changed ${from} in ${file}`); let cid;
      try { track(abs); writeFileSync(abs, lines.join(nl)); } finally { cid = end(`changed ${from} to ${place.suggest} in ${file} line ${line}`); }
      try { appendFileSync(join(root, '.picker', 'CHANGES.md'), `\n## ${stamp()} · Changed on the before/after page\n- ${file}:${line} ${from} → ${place.suggest}\n`); } catch {}
      try { log(root, 'fix', { tool: 'page', places: 1, by_kind: { [place.kind]: 1 }, files: [file], one: true }); } catch {}
      decide(root, key, { state: 'changed', to: place.suggest, undo_id: cid });
      note(`On the before/after page the user changed ${file} line ${line} from ${from} to ${place.suggest}. Re-read the file before editing it.`);
      return { ok: true, state: 'changed', to: place.suggest, undo_id: cid, summary: `Changed to ${place.suggest}.` };
    },

    async undo(root, b) {
      const { undo_id, file, line, key } = b || {};
      if (!undo_id && !(file && line)) return { ok: false, error: 'bad-request', status: 400, summary: 'Which change to undo was not given.' };
      if (busy()) return BUSY;
      const r = undo_id ? undo({ path: root, id: String(undo_id), confirm: true }) : undo({ path: root, file: String(file), line: +line, confirm: true });
      const done = undo_id ? (r.files || []).length : /^Put back/.test(r.summary || '') ? 1 : 0;
      if (!done) return { ok: false, error: r.error || 'nothing', summary: r.summary || 'Nothing to undo.' };
      try { log(root, 'undo', { tool: 'page', places: done, files: undo_id ? r.files : [file], one: true }); } catch {}
      if (key) decide(root, key, file && !undo_id ? { state: 'undone' } : null);
      note(`On the before/after page the user undid a change: ${r.summary} Re-read changed files before editing them.`);
      return { ok: true, state: 'undone', summary: r.summary, skipped: r.skipped || [] };
    },

    async fix(root) {
      if ((config().plan || 'free') === 'free') return { ok: false, error: 'pro', url: BUY, summary: 'Fixing places for you is part of Picker Pro.' };
      if (busy()) return BUSY;
      const r = await fixAll(root);
      if (!r || r.error) return { ok: false, error: (r && r.error) || 'failed', summary: (r && r.summary) || 'Nothing was changed.' };
      note(`On the before/after page the user asked Picker to fix every place: ${r.summary} Re-read changed files before editing them.`);
      return { ok: true, state: 'fixed', summary: r.summary, page: r.page || null, reload: true };
    },
  };
}
