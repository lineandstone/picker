# Picker by LINE & STONE

Built for AI workflows. Picker helps you set down one design spec for your project (colours by role, spacing, corners, type, icons) and hands it to your AI coding assistant as files it follows. It starts from what your project already uses: your own icon set and colours work as they are. If you want new ones, LINE & STONE icons and style kits are there, in the form your platform uses. Your assistant reads and edits the code; Picker never does.

Picker is free.

```
npx -y @lineandstone/icons-mcp setup
```

**Claude Code plugin:** `/plugin install picker --marketplace lineandstone/picker`

## How it works

1. Say **"set up this project's design spec"** (or "try the Celadon kit on this project").
2. Your assistant reads what the project already has (theme, CSS variables, Tailwind config, asset catalog) and asks only what is still open, one short question at a time, each with a default you can accept.
3. Picker writes the spec into the project:
   - `DESIGN.md`: the spec in plain words, for people and for any AI.
   - `design/tokens.json` (and `tokens.dark.json`): the same values as [DTCG](https://www.designtokens.org/) design tokens.
   - Theme files for the platforms the project has: `design/theme.css` (CSS variables), `design/tailwind.css` (Tailwind v4), `design/Theme.swift` (SwiftUI), `design/Theme.kt` (Jetpack Compose).
   - A short **Design** section in the rules your AI reads (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, Copilot instructions; `AGENTS.md` is created if the project has none).
4. A local page shows the spec on sample web, iPhone and Android screens, light and dark (`.picker/style-preview.html`).

From then on, your assistant follows the spec when it writes UI. The files are yours: edit them, commit them, keep them if you stop using Picker. A file Picker did not write is never replaced without asking.

Picker does not check or change your code. Applying the spec to existing screens is work your assistant does, with you, like any other change.

## Icons and style kits

- **Icons**: `search_icons` finds LINE & STONE icons by meaning, `map_icons` looks up the LINE & STONE equivalent of Lucide, Heroicons, Tabler, Phosphor, Feather and Material names, and `export_icons` writes them as SVG files, React or Vue components, an iOS asset catalog or Android vector drawables. 100 icons are free; the full set comes with a LINE & STONE purchase.
- **Style kits**: colours, corners, type and icon size that belong together (`list_kits`). The 4 main colours of every kit are free. The full kit (every colour role, light and dark) comes with the kit download.
- Bought something? Download it from https://lineandstoneco.com/updates/ with your licence key and leave the `.zip` in Downloads (or Desktop, Documents). Picker finds it by itself; there is nothing to activate.

## Privacy

Full policy: https://lineandstoneco.com/legal/privacy/#picker

- Picker reads no project code and uploads nothing from your project. Your assistant reads the project; Picker only writes the spec files you agreed to.
- To look up icon names from other libraries, Picker asks its server (picker-api.lineandstoneco.com) for the name table once and keeps it in memory. That request carries a random install id and the Picker version, nothing else.
- Searching and inserting LINE & STONE icons, the spec, the preview and the kits work offline. Behind a proxy (HTTPS_PROXY set), Picker restarts itself with Node's proxy support turned on (NODE_USE_ENV_PROXY=1, Node 22.21+ or 24.5+).

## Tools

`start_style`, `save_style`, `preview_style`, `list_kits`, `export_icons`, `search_icons`, `get_icon`, `map_icons`, `list_categories`, `picker_status`.

Picker 2.0 no longer checks or fixes code (1.0's `check_ui`, `fix_style`, `unify_icons` and the end-of-task check are gone). Running `setup` again removes the end-of-task hook an earlier version added; until then the old hook does nothing.

## Uninstall

`npx -y @lineandstone/icons-mcp uninstall [project folder]` takes Picker off this computer: its server entry in every AI app (files Picker created are deleted; in shared files only Picker's lines go) and its settings folder. Given a project folder, it also removes `.picker/`. The spec Picker wrote (`DESIGN.md`, `design/`, the Design section) is yours and stays.

## Feedback

Found a bug or have an idea? [Open an issue](https://github.com/lineandstone/picker/issues/new). Please don't paste licence keys or private code.

## Licences

Code: MIT (see LICENSE). LINE & STONE free icons: see LICENSE-ICONS-FREE.txt. The names "Picker" and "LINE & STONE" and the logo are trademarks and are not covered by the MIT licence (see TRADEMARKS.md).
