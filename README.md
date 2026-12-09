# Picker by LINE & STONE

Built for AI workflows. When an AI assistant writes your UI, it often mixes icons from several libraries. Picker finds the mix and makes every icon come from one library: Lucide, Heroicons, Tabler, Phosphor, Feather, Material or LINE & STONE.

## What Picker works with

- **Web front-ends:** React, Next.js, Vue, Nuxt, Svelte, SvelteKit, Astro, plain HTML/CSS, Tailwind CSS (CSS, SCSS, JSX/TSX, Vue, Svelte and Astro files).
- **Not yet:** native iOS (Swift, SwiftUI), Android (Kotlin, Compose) and Flutter apps. In those projects Picker says so plainly and does not propose or check a style.
- Folders such as `docs/`, `design/` or `mockups/` are never read as your app's style. A `website/` next to your app is read on its own, so the two styles do not mix. To leave out any other folder, list it in `.pickerignore`.
- The automatic check after each task runs only in projects where you saved a style. Elsewhere it stays silent, apart from one short first look in a web project.

**Claude Code plugin:** `/plugin install picker --marketplace lineandstone/picker`

## How it works

1. Say **"unify the icons"** to your assistant.
2. It answers in one line, for example: *Will unify 23 icon uses in 9 files to Lucide; 3 without a sure match stay as they are. Continue?*
3. Say yes. It edits the files and tells you how to undo.

After that, Picker remembers the project's icon style (library, size, stroke width). Whenever your assistant writes new UI, it checks the icons against that style and tells you in one line only if something is off.

After every unify or fix, your assistant answers in one line with a **before/after link**. It opens a page on your computer (`.picker/report.html`) with three columns: what Picker unified, what it left on purpose (status colours, demo areas, places you chose to leave), and what is worth a look. Each run is also added to `.picker/CHANGES.md`, so your team sees what changed. Open the latest page any time with `npx -y @lineandstone/icons-mcp report`. If your app runs on a local dev server, the page shows your own screens before and after, with each changed place marked (taken with the Chrome or Edge already on your computer; the images stay in `.picker/screens/`).

Every piece of work is also added to `.picker/timeline.jsonl` (when the style was set, what was unified or fixed, what each check found, what was undone), so a project keeps the whole story of what Picker did for it.

The buttons on the before/after page work right away: **Leave** leaves that one place as it is and Picker stops reporting it (it is noted in `.picker/STYLE.md` as an allowed exception), **Fix** puts in the value from your style (Pro), and **Undo** takes either back. There is no "submit" step. The page talks only to Picker on your own computer (`127.0.0.1`, with a one-time key that other web pages cannot read); nothing goes online. The buttons work while your AI tool is open; to open the page with working buttons at any other time, run `npx -y @lineandstone/icons-mcp report` in the project folder.

Changed your mind? Say **"undo"**: Picker puts back its latest change (a fix, a unify, or a change to the project style), one change per call, newest first. It keeps the files as they were in `.picker/undo/` on your computer (the last 20 changes) and never overwrites a file you edited again since, unless you say so.

Picker never edits your code by itself. If the project has no Git history or uncommitted changes, your assistant will suggest a backup first.

## Privacy

Full policy: https://lineandstoneco.com/legal/privacy/#picker

- The project scan runs **on your computer**. Your code, file names and paths never leave it.
- To unify, Picker sends the Picker server only: icon names, which library they come from, the target library, your licence code (stored only as a salted hash), a random install id and the Picker version.
- The project style is kept on your computer. With Pro or Team it is also saved with your licence (only the library, size and stroke width), so your other computers and your team use the same style. Checking icons against it runs on your computer.
- Searching and inserting LINE & STONE icons, and unlocking a purchased LINE & STONE download, work offline.
- Checking colours, spacing and the project style uses rules from Picker's server (picker-api.lineandstoneco.com); colour values are not sent. The last rules are kept on your computer, encrypted, so checking goes on when the server cannot be reached (only updates pause). Pro and Team keep fixing offline for 7 days after the licence was last confirmed.
- With Pro or Team, the shared project style is stored under a one-way hash of the project (of its Git remote, or its folder), never its name or path. In a cloud coding session with limited internet, add that address to the session's allowed hosts. Behind a proxy (HTTPS_PROXY set), Picker restarts itself with Node's proxy support turned on (NODE_USE_ENV_PROXY=1, Node 22.21+ or 24.5+).
- To keep demo screens or examples out of the project style, list them in a `.pickerignore` file (one path or glob per line), or wrap them in `picker-ignore-start` / `picker-ignore-end` comments, or add `data-picker-ignore` to the element.

## Plans

- **Free**: search and insert icons, scan and check icons, colours and spacing without limits. Picker shows where something is out of style and, if you ask, a preview of the fix (the before/after page, nothing changed); applying it is Pro. The style file and the rules Picker writes for your AI hold the icon library and main colours.
- **Pro**: remembers your full project style, writes every value into the rules your AI reads (CLAUDE.md, AGENTS.md), and checks and fixes every change against it: icons, colours, spacing, corners and font sizes. A new value can be made part of the style in one step ("make it a rule"). Any library, up to 3 computers. A computer unused for 30 days frees its place by itself; to free one now, ask your assistant to list your Picker computers and remove one.
- **Team**: from 1 seat, 2 computers per seat, one shared project style. You get one licence code per seat; the whole team can use any of them, they all count together. To bring in a teammate, ask your assistant for a **Picker team invite link** and send it to them: they open it, then click Confirm when their AI app asks (the licence code itself never needs to be shared). Ask it to list the team's computers to see who uses it, or remove one. Computers unused for 30 days free their place automatically.

Activating: tell your assistant "activate Picker". It opens a page in your browser; click Confirm. Or paste the licence code from the purchase email ("activate Picker with …"), or enter it in the Claude Desktop extension settings.

If you stop paying, nothing is taken away: your project style (`.picker/STYLE.md`) and the rules Picker wrote for your AI stay in your project and keep working, and checking stays free.

## Tools

`search_icons`, `get_icon`, `map_icons`, `list_categories` (unchanged from Icon Picker 0.3.x), `audit_icons`, `unify_icons`, `propose_style` / `confirm_style` (remember the project style), `audit_tokens`, `unify_tokens`, `fix_style`, `add_rule`, `preview_kit`, `undo` (puts back Picker's latest change), `check_ui` (once per finished task, checks what changed since the last commit against the project style: icons, colours, spacing, corners, font sizes; answers "OK" when all is fine and never repeats itself), `set_style`, `picker_status`, `picker_activate`, `picker_team`.

`setup` also adds an end-of-task hook (`npx -y @lineandstone/icons-mcp check`) in the apps that have one: Claude Code, Codex, Cursor, Gemini CLI, Windsurf / Devin and VS Code (Copilot). The check then runs on your computer when the assistant finishes a task, without the assistant calling a tool. It stays silent when nothing is wrong, so a clean change costs no AI tokens. Codex asks you once to approve it (`/hooks`). In apps without hooks (Cline, Claude Desktop) the assistant calls the check itself. To turn it off, remove the line from the app's hook file (`~/.claude/settings.json`, `~/.codex/hooks.json`, `~/.cursor/hooks.json`, `~/.gemini/settings.json`, `~/.config/devin/config.json`, `~/.copilot/hooks/picker.json`).

## Uninstall

`npx -y @lineandstone/icons-mcp uninstall [project folder]` takes Picker off this computer: its server entry and end-of-task check in every AI app (files Picker created are deleted; in shared files only Picker's lines go), and its settings folder. Given a project folder (or run inside one), it also removes `.picker/` and the "Project style (kept by Picker)" section from CLAUDE.md, AGENTS.md and GEMINI.md. Nothing else is touched; a test checks that home and project end up byte-for-byte as they were before setup.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/lineandstone/picker/issues/new). Please don't paste licence keys or private code.

## Licences

Code: MIT (see LICENSE). LINE & STONE free icons: see LICENSE-ICONS-FREE.txt. When you unify to an open-source library, that library's own licence applies (Lucide ISC; Heroicons, Tabler, Phosphor, Feather MIT; Material Icons Apache 2.0) and Picker reports it with the result. The names "Picker" and "LINE & STONE" and the logo are trademarks and are not covered by the MIT licence (see TRADEMARKS.md).
