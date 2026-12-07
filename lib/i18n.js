// Picker speaks the user's language (founder 12-06: "不可能都是中文版"). Which language: the one the user talks to
// their assistant in (the assistant passes it as `lang`, remembered per project), else this computer's language,
// else English. Every text Picker writes for people (CHANGES.md, STYLE.md, the page's answers) comes from this table;
// adding a language means adding one block here, one in the engine's STYLE.md table and one in the pages' table.
// Tool answers meant for the assistant stay in English: the assistant tells the user in the user's own language.
import { project, setProject } from './config.js';

export const LANGS = ['en', 'zh'];
export const norm = (l) => { const m = String(l || '').toLowerCase().match(/^([a-z]{2,3})/); return m && LANGS.includes(m[1]) ? m[1] : null; };
export function systemLang() {
  const env = process.env.LC_ALL || process.env.LC_MESSAGES || process.env.LANG || process.env.LANGUAGE || '';
  let intl = ''; try { intl = Intl.DateTimeFormat().resolvedOptions().locale; } catch {}
  return norm(env.replace(/^C(\.|$).*/, '')) || norm(intl) || null;
}
export const langOf = (root) => norm(project(root).lang) || systemLang() || 'en';
// the assistant tells Picker the conversation's language; any code it gives is kept, a language Picker lacks reads as English
export function setLang(root, l) { const c = String(l || '').toLowerCase().slice(0, 12); if (c && c !== project(root).lang) setProject(root, { lang: c }); }

const T = {
  en: {
    'changes.title': '# Picker changes',
    'changes.intro': 'What Picker changed in this project, newest last. The before/after page (.picker/report.html) shows the latest run on the computer that made it.',
    'changes.counts': (n) => `${n.fixed} changed${n.kept ? `, ${n.kept} left on purpose` : ''}${n.review ? `, ${n.review} to look at` : ''}.`,
    'changes.more': (n) => `… and ${n} more`,
    'tool.unify_icons': 'Icons unified', 'tool.unify_tokens': 'Colours and tokens unified', 'tool.fix_style': 'Fixed to the project style', 'tool.keep': 'Left on purpose', 'tool.confirm_style': 'Project style set', 'tool.check_ui': 'Checked',
    'page.left': 'Left on purpose', 'page.fixed': 'Fixed on the before/after page', 'page.undone': 'Undone on the before/after page', 'undone': 'Undone',
    'line.left': '(left as is, allowed in the project style)', 'line.notLeft': '(no longer left as is)', 'line.back': '(put back)',
    'undo.what': (what, n, skipped) => `Undid ${what}: ${n} file${n === 1 ? '' : 's'} put back${skipped ? `, ${skipped} left as they are` : ''}.`,
    // answers shown on the page
    'a.badRequest': 'Which place, and keep or change, was not given.', 'a.icon': 'Icons are changed by your assistant. Copy this line to it.',
    'a.pro': 'Fixing places for you is part of Picker Pro.', 'a.rulePro': 'Making a new value part of your style is part of Picker Pro.', 'a.ruled': (v) => `${v} is now part of your project style. Every AI follows it, and Picker will not report it again.`, 'a.ruleIcon': 'Only an icon size can become a rule; a different stroke stays off the style.', 'page.ruled': 'Made part of the style', 'a.offline': 'Picker could not reach its server, so nothing was changed.',
    'a.busy': 'Picker is busy with another change. Try again in a moment.', 'a.moved': 'This place has changed since the check, so nothing was done. Run the check again.',
    'a.movedMany': 'Nothing was done: these places changed since the check. Run the check again.', 'a.noSuggestion': 'Picker has no value from your style to put here. Leave it, or ask your assistant.',
    'a.iconShort': 'Icons are changed by your assistant.', 'a.movedShort': 'This place has changed since the check.', 'a.noSuggestionShort': 'Picker has no value from your style to put here.',
    'a.unreadable': 'This file cannot be read.', 'a.lineMoved': 'This line has changed since the check.', 'a.notLeft': 'Not left as is.', 'a.nothing': 'Nothing was changed.',
    'a.left1': (v, f) => `Left as is. Picker will not report ${v} in ${f} again.`, 'a.leftN': (n) => `Left ${n} places as they are.`,
    'a.fixed1': (to) => `Fixed to ${to}.`, 'a.fixedN': (n) => `Fixed ${n} places.`, 'a.someFailed': (n) => ` ${n} could not be done.`,
    'a.undoWhich': 'Which change to undo was not given.', 'a.undoMoved': 'This changed again since, so nothing was undone.', 'a.undoNothing': 'Nothing to undo.',
    'a.undone': (n, f) => `Undone: ${n} place${n === 1 ? '' : 's'} back as ${n === 1 ? 'it was' : 'they were'}.${f ? ` ${f} changed again since and stay as they are.` : ''}`,
    'a.undoOffline': 'Picker could not reach its server, so nothing was undone.', 'a.failed': 'Picker could not do that. Nothing was changed.', 'a.stale': 'This page is out of date. Open it again from Picker.',
  },
  zh: {
    'changes.title': '# Picker 改动记录',
    'changes.intro': 'Picker 在这个项目里改过的地方，最新的在最后。前后对比页（.picker/report.html）只保存在做这次改动的那台电脑上。',
    'changes.counts': (n) => `改了 ${n.fixed} 处${n.kept ? `，特意保留 ${n.kept} 处` : ''}${n.review ? `，${n.review} 处需要看一眼` : ''}。`,
    'changes.more': (n) => `……还有 ${n} 处`,
    'tool.unify_icons': '统一了图标', 'tool.unify_tokens': '统一了颜色和令牌', 'tool.fix_style': '按项目风格修复', 'tool.keep': '特意保留', 'tool.confirm_style': '设定了项目风格', 'tool.check_ui': '检查',
    'page.left': '特意保留', 'page.fixed': '在前后对比页上修复', 'page.undone': '在前后对比页上撤回', 'undone': '已撤回',
    'line.left': '（保持原样，记为项目风格里的例外）', 'line.notLeft': '（不再保持原样）', 'line.back': '（已放回）',
    'undo.what': (what, n, skipped) => `撤回了${what}：${n} 个文件已放回${skipped ? `，${skipped} 个保持现状` : ''}。`,
    'a.badRequest': '没有说明是哪一处，以及保留还是修复。', 'a.icon': '图标由你的助手来改。把这句话复制给它。',
    'a.pro': '让 Picker 替你修复是 Picker Pro 的功能。', 'a.rulePro': '把新数值定为项目规则是 Picker Pro 的功能。', 'a.ruled': (v) => `${v} 已定为项目规则。以后所有 AI 都照它做，Picker 不再报告它。`, 'a.ruleIcon': '图标只能把尺寸定为规则；线宽不同的仍按项目风格报告。', 'page.ruled': '定为项目规则', 'a.offline': 'Picker 连不上服务器，什么都没改。',
    'a.busy': 'Picker 正在处理另一项改动，请稍后再试。', 'a.moved': '检查之后这里又变了，所以没有改动。请重新检查一次。',
    'a.movedMany': '没有改动：检查之后这些地方又变了。请重新检查一次。', 'a.noSuggestion': '你的风格里没有合适的值可以放在这里。可以不改，或者让助手处理。',
    'a.iconShort': '图标由你的助手来改。', 'a.movedShort': '检查之后这里又变了。', 'a.noSuggestionShort': '你的风格里没有合适的值。',
    'a.unreadable': '这个文件读不了。', 'a.lineMoved': '检查之后这一行又变了。', 'a.notLeft': '没能保持原样。', 'a.nothing': '什么都没改。',
    'a.left1': (v, f) => `已保持原样。Picker 不会再报告 ${f} 里的 ${v}。`, 'a.leftN': (n) => `${n} 处已保持原样。`,
    'a.fixed1': (to) => `已改为 ${to}。`, 'a.fixedN': (n) => `已修复 ${n} 处。`, 'a.someFailed': (n) => `有 ${n} 处没能完成。`,
    'a.undoWhich': '没有说明要撤回哪一项。', 'a.undoMoved': '之后又改过了，所以没有撤回。', 'a.undoNothing': '没有可以撤回的改动。',
    'a.undone': (n, f) => `已撤回：${n} 处恢复原样。${f ? `有 ${f} 处之后又改过，保持现状。` : ''}`,
    'a.undoOffline': 'Picker 连不上服务器，没有撤回。', 'a.failed': 'Picker 没能完成，什么都没改。', 'a.stale': '这个页面已经过期，请从 Picker 重新打开。',
  },
};
export function t(lang, key, ...a) { const v = (T[lang] || T.en)[key] ?? T.en[key]; return typeof v === 'function' ? v(...a) : v ?? key; }
export const keys = (lang) => Object.keys(T[lang] || {});
