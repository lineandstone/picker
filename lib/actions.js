// What the buttons on the before/after page do (lib/live.js serves the page). Each click takes effect at once and can
// be undone from the same page: keep a place (an allowed exception in the project style), change a place (Pro: to
// the value Picker suggests, never to a value the page sends), undo a change, fix every place (Pro).
// The assistant hears about clicks on its next Picker call (takeNotes), so it never works from an old picture.
import { readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { begin, end, busy, undo, track, dropRun } from './undo.js';
import { log } from './timeline.js';
import { ignore } from './report.js';
import { decide, decisions, placeKey } from './live.js';
import { config } from './config.js';

const BUY = 'https://lineandstoneco.com/picker/?utm_source=picker&utm_medium=report';
const WORD = { color: 'colour', radius: 'corner', spacing: 'spacing', font: 'text size', icon: 'icon' };
const notes = [];
export const takeNotes = () => notes.splice(0);
const note = (s) => { notes.push(s); if (notes.length > 20) notes.shift(); };
const BUSY = { ok: false, error: 'busy', status: 409, summary: 'Picker is busy with another change. Try again in a moment.' };
const stamp = () => new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

export function actions({ engine, fixAll, recheck = null }) {
  return {
    // one place { file, line, kind, value, choice }, or several at once { items: [...], choice }: one undo step for all
    async decide(root, b) {
      const choice = b && b.choice, many = Array.isArray(b && b.items), items = many ? b.items.slice(0, 500) : [b || {}];
      if (!['keep', 'change'].includes(choice) || !items.length || items.some((i) => !i || !i.file || !i.line || i.value == null)) return { ok: false, error: 'bad-request', status: 400, summary: 'Which place, and keep or change, was not given.' };
      if (!many && items[0].kind === 'icon') { const { file, line } = items[0]; return { ok: false, error: 'ask-assistant', say: `Picker, ${choice} the icon in ${file} line ${line}`, summary: 'Icons are changed by your assistant. Copy this line to it.' }; }
      if (choice === 'change' && (config().plan || 'free') === 'free') return { ok: false, error: 'pro', url: BUY, summary: 'Fixing places for you is part of Picker Pro.' };
      let eng; try { eng = await engine(); } catch { return { ok: false, error: 'offline', summary: 'Picker could not reach its server, so nothing was changed.' }; }
      if (busy()) return BUSY;
      try { ignore(root, ['decisions.json']); } catch {}
      // the places as the engine sees them now, one check per file (a stale page cannot change the wrong thing)
      const seen = new Map(), now = (file) => { if (!seen.has(file)) { const r = eng.checkStyle({ path: root, files: [file] }); seen.set(file, (r.report && r.report.review) || []); } return seen.get(file); };
      const done = [], failed = [], kept = new Set(), log1 = [], kinds = {};
      begin(root, choice === 'keep' ? 'keep' : 'fix_style'); let id;
      try {
        for (const it of items) {
          const key = placeKey(it), v = String(it.value).toLowerCase();
          const place = it.kind === 'icon' ? null : now(it.file).find((i) => +i.line === +it.line && String(i.value).toLowerCase() === v);
          if (!place) { failed.push({ key, error: it.kind === 'icon' ? 'ask-assistant' : 'moved', summary: it.kind === 'icon' ? 'Icons are changed by your assistant.' : 'This place has changed since the check.' }); continue; }
          if (choice === 'keep') {
            const k = `${it.file}|${v}|${place.selector || it.line}`;
            if (!kept.has(k)) { const r = eng.allowPlace({ path: root, file: it.file, value: place.value, kind: place.kind, line: +it.line, selector: place.selector || null }); if (!r || !r.ok) { failed.push({ key, error: (r && r.error) || 'failed', summary: (r && r.summary) || 'Not left as is.' }); continue; } kept.add(k); }
            log1.push(`- ${it.file}:${it.line} ${place.value} (left as is, allowed in the project style)`); done.push({ key, state: 'kept', file: it.file, line: +it.line, value: place.value, kind: place.kind, selector: place.selector || null });
          } else {
            if (!place.suggest) { failed.push({ key, error: 'no-suggestion', summary: 'Picker has no value from your style to put here.' }); continue; }
            const abs = join(root, it.file); let text; try { text = readFileSync(abs, 'utf8'); } catch { failed.push({ key, error: 'moved', summary: 'This file cannot be read.' }); continue; }
            const nl = text.includes('\r\n') ? '\r\n' : '\n', lines = text.split(nl), cur = lines[it.line - 1] ?? '', at = cur.toLowerCase().indexOf(v);
            if (at < 0) { failed.push({ key, error: 'moved', summary: 'This line has changed since the check.' }); continue; }
            const from = cur.slice(at, at + v.length);
            lines[it.line - 1] = cur.slice(0, at) + place.suggest + cur.slice(at + from.length);
            track(abs); writeFileSync(abs, lines.join(nl));
            log1.push(`- ${it.file}:${it.line} ${from} → ${place.suggest}`); done.push({ key, state: 'changed', to: place.suggest, from, file: it.file, line: +it.line, kind: place.kind });
          }
          kinds[place.kind] = (kinds[place.kind] || 0) + 1;
        }
      } finally { id = end(done.length ? `${choice === 'keep' ? 'left' : 'fixed'} ${done.length} place${done.length === 1 ? '' : 's'} on the before/after page` : null); }
      if (!done.length) { const f = failed[0] || {}; return { ok: false, error: f.error || 'moved', status: f.error === 'moved' ? 409 : 200, summary: many ? 'Nothing was done: these places changed since the check. Run the check again.' : (f.error === 'moved' ? 'This place has changed since the check, so nothing was done. Run the check again.' : f.error === 'no-suggestion' ? 'Picker has no value from your style to put here. Leave it, or ask your assistant.' : f.summary || 'Nothing was changed.'), failed }; }
      const n = done.length, files = [...new Set(done.map((d) => d.file || d.key.split(':')[0]))];
      try { appendFileSync(join(root, '.picker', 'CHANGES.md'), `\n## ${stamp()} · ${choice === 'keep' ? 'Left on purpose' : 'Fixed on the before/after page'}\n${log1.join('\n')}\n`); } catch {}
      try { log(root, choice === 'keep' ? 'learn' : 'fix', { tool: 'page', places: n, by_kind: kinds, ...(choice === 'keep' ? { kept: n } : { files }), one: true }); } catch {}
      for (const { key: k, ...d } of done) decide(root, k, { ...d, undo_id: id });
      const first = items[0], w = WORD[first.kind] || first.kind;
      note(choice === 'keep'
        ? `On the before/after page the user left ${n === 1 ? `the ${w} ${first.value} in ${first.file} line ${first.line}` : `${n} places (${files.join(', ')})`}; Picker will not report ${n === 1 ? 'it' : 'them'} again.`
        : `On the before/after page the user fixed ${n === 1 ? `${first.file} line ${first.line} from ${first.value} to ${done[0].to}` : `${n} places in ${files.join(', ')} to the project style`}. Re-read these files before editing them.`);
      const summary = choice === 'keep' ? (n === 1 ? `Left as is. Picker will not report ${first.value} in ${first.file} again.` : `Left ${n} places as they are.`) : (n === 1 ? `Fixed to ${done[0].to}.` : `Fixed ${n} places.`);
      return many ? { ok: true, state: choice === 'keep' ? 'kept' : 'changed', undo_id: id, done: done.map(({ key, state, to }) => ({ key, state, ...(to ? { to } : {}) })), failed, summary: summary + (failed.length ? ` ${failed.length} could not be done.` : '') }
        : { ok: true, state: done[0].state, undo_id: id, ...(done[0].to ? { to: done[0].to } : {}), summary };
    },

    // A click made on this page is taken back place by place (other clicks since stay as they are); a row of an
    // earlier fix goes back by its line; anything else by its whole undo step.
    async undo(root, b) {
      const { undo_id, file, line, key, keys } = b || {};
      if (!undo_id && !(file && line)) return { ok: false, error: 'bad-request', status: 400, summary: 'Which change to undo was not given.' };
      if (busy()) return BUSY;
      const all = decisions(root), ks = [key, ...(Array.isArray(keys) ? keys : [])].filter(Boolean);
      const mine = undo_id ? ks.filter((k) => all[k] && all[k].undo_id === undo_id && all[k].file) : [];
      if (undo_id && !mine.length && ks.length === 0) for (const [k, d] of Object.entries(all)) if (d.undo_id === undo_id && d.file) mine.push(k);
      if (mine.length) {
        let eng = null; const back = [], failed = [];
        for (const k of mine) {
          const d = all[k];
          if (d.state === 'kept') {
            // still kept by another click (same value in the same file)? then only this mark goes
            const others = Object.entries(all).some(([o, x]) => o !== k && !mine.includes(o) && x.state === 'kept' && x.file === d.file && String(x.value).toLowerCase() === String(d.value).toLowerCase() && (d.selector ? x.selector === d.selector : x.line === d.line));
            if (!others) { try { eng ||= await engine(); } catch { return { ok: false, error: 'offline', summary: 'Picker could not reach its server, so nothing was undone.' }; }
              const r = eng.allowPlace({ path: root, file: d.file, value: d.value, line: d.line, selector: d.selector || null, remove: true }); if (!r || !r.ok) { failed.push(k); continue; } }
            back.push(`- ${d.file}:${d.line} ${d.value} (no longer left as is)`);
          } else if (d.state === 'changed') {
            const abs = join(root, d.file); let text; try { text = readFileSync(abs, 'utf8'); } catch { failed.push(k); continue; }
            const nl = text.includes('\r\n') ? '\r\n' : '\n', lines = text.split(nl), cur = lines[d.line - 1] ?? '', at = cur.indexOf(d.to);
            if (at < 0) { failed.push(k); continue; }
            lines[d.line - 1] = cur.slice(0, at) + d.from + cur.slice(at + d.to.length); writeFileSync(abs, lines.join(nl));
            back.push(`- ${d.file}:${d.line} ${d.to} → ${d.from} (put back)`);
          } else { failed.push(k); continue; }
          decide(root, k, null);
        }
        if (!back.length) return { ok: false, error: 'moved', summary: 'This changed again since, so nothing was undone.' };
        if (!Object.values(decisions(root)).some((d) => d.undo_id === undo_id)) dropRun(root, undo_id);
        try { appendFileSync(join(root, '.picker', 'CHANGES.md'), `\n## ${stamp()} · Undone on the before/after page\n${back.join('\n')}\n`); } catch {}
        try { log(root, 'undo', { tool: 'page', places: back.length, files: [...new Set(mine.map((k) => all[k].file))], one: true }); } catch {}
        const summary = `Undone: ${back.length} place${back.length === 1 ? '' : 's'} back as ${back.length === 1 ? 'it was' : 'they were'}.${failed.length ? ` ${failed.length} changed again since and stay as they are.` : ''}`;
        note(`On the before/after page the user undid ${back.length} of their clicks (${[...new Set(mine.map((k) => all[k].file))].join(', ')}). Re-read these files before editing them.`);
        return { ok: true, state: 'undone', summary, skipped: failed };
      }
      const r = undo_id ? undo({ path: root, id: String(undo_id), confirm: true }) : undo({ path: root, file: String(file), line: +line, confirm: true });
      const done = undo_id ? (r.files || []).length : /^Put back/.test(r.summary || '') ? 1 : 0;
      if (!done) return { ok: false, error: r.error || 'nothing', summary: r.summary || 'Nothing to undo.' };
      try { log(root, 'undo', { tool: 'page', places: done, files: undo_id ? r.files : [file], one: true }); } catch {}
      for (const k of ks) decide(root, k, file && !undo_id ? { state: 'undone' } : null);
      note(`On the before/after page the user undid a change: ${r.summary} Re-read changed files before editing them.`);
      // a whole fix taken back (Undo all on the success page): a fresh page of what is off the style now
      const page = undo_id && recheck ? await recheck(root).catch(() => null) : null;
      return { ok: true, state: 'undone', summary: r.summary, skipped: r.skipped || [], ...(page ? { page } : {}) };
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
