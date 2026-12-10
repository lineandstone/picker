#!/usr/bin/env python3
"""Builds lineandstone-icons.mcpb: the one-click Claude Desktop extension for Picker (zip with manifest.json).
Same extension name as Icon Picker 0.3.x, so Claude Desktop treats it as an update.
Usage: python3 scripts/build-mcpb.py [icon.png] -> dist/lineandstone-icons.mcpb"""
import json, os, sys, zipfile
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
pkg = json.load(open(os.path.join(R, 'package.json')))
manifest = {
  "manifest_version": "0.3",
  "name": "lineandstone-icons",
  "display_name": "Picker by LINE & STONE",
  "version": pkg["version"],
  "description": "Set down one design spec for your project from the icons and colours it already uses; LINE & STONE icons and style kits optional. Free.",
  "long_description": "Say \"set up this project's design spec\": your assistant reads what the project already has and asks only what is open (colours by role, spacing, corners, type, icons). Picker writes DESIGN.md, DTCG design tokens, theme files (CSS, Tailwind, SwiftUI, Compose) and a short Design section in the rules your AI reads, and shows the result on sample screens. It also hands your assistant LINE & STONE icons (SVG, React, Vue, iOS, Android) and style kits. Picker reads no code and uploads nothing. Free.",
  "author": {"name": "LINE & STONE", "email": "lineandstoneco@gmail.com", "url": "https://lineandstoneco.com"},
  "homepage": "https://lineandstoneco.com/tools/mcp/",
  "repository": {"type": "git", "url": "https://github.com/lineandstone/picker"},
  "icon": "icon.png",
  "server": {
    "type": "node",
    "entry_point": "bin/server.js",
    "mcp_config": {"command": "node", "args": ["${__dirname}/bin/server.js"],
      "env": {"LS_ICONS_DIR": "${user_config.download}"}}
  },
  "user_config": {
    "download": {"type": "directory", "title": "Your LINE & STONE download (optional)",
      "description": "Only if you bought the full icon set and keep it outside Downloads: choose the unzipped folder.",
      "multiple": False, "required": False}
  },
  "tools": [
    {"name": "start_style", "description": "Start setting down the project's design spec"},
    {"name": "save_style", "description": "Write DESIGN.md, tokens, theme files and AI rules"},
    {"name": "preview_style", "description": "See a style on sample web, iPhone and Android screens"},
    {"name": "list_kits", "description": "LINE & STONE style kits"},
    {"name": "export_icons", "description": "Write icons as SVG, React, Vue, iOS or Android files"},
    {"name": "search_icons", "description": "Find LINE & STONE icons by meaning"},
    {"name": "get_icon", "description": "Get one icon as SVG or React / Vue code"},
    {"name": "map_icons", "description": "Map other libraries' icon names to LINE & STONE"},
    {"name": "list_categories", "description": "List categories and what is unlocked"},
    {"name": "picker_status", "description": "Version and which assets this computer has"}
  ],
  "keywords": ["design spec", "design tokens", "design system", "icons", "lucide", "heroicons", "tabler", "phosphor", "material", "react", "vue"],
  "license": "Code: see LICENSE; free icons: Essentials CC BY 4.0, others LINE & STONE Free License 1.0; paid icons under your purchase licence; third-party icon libraries keep their own licences",
  "privacy_policies": ["https://lineandstoneco.com/legal/privacy/#picker"],
  "compatibility": {"platforms": ["darwin", "win32", "linux"], "runtimes": {"node": ">=18.0.0"}}
}
os.makedirs(os.path.join(R, 'dist'), exist_ok=True)
out = os.path.join(R, 'dist', 'lineandstone-icons.mcpb')
icon = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'assets', 'icon.png')
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED) as z:
  z.writestr('manifest.json', json.dumps(manifest, indent=2, ensure_ascii=False))
  z.write(icon, 'icon.png')
  for f in ['package.json', 'README.md', 'LICENSE', 'LICENSE-ICONS-FREE.txt']: z.write(os.path.join(R, f), f)
  for d in ['bin', 'lib', 'data']:
    for n in sorted(os.listdir(os.path.join(R, d))): z.write(os.path.join(R, d, n), f'{d}/{n}')
print(out, os.path.getsize(out))
