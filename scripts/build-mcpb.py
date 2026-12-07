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
  "description": "Keeps the icons in your AI-built UI in one style. Built for AI workflows.",
  "long_description": "Ask your assistant to unify the icons: Picker scans your project on your computer, finds where Lucide, Heroicons, Tabler, Phosphor, Feather, Material and LINE & STONE icons are mixed, and switches them to the one library you choose. It shows one summary line first and changes nothing until you say yes. Your code never leaves your computer; only icon names go to the Picker server. Searching and inserting LINE & STONE icons works offline as before. Free: unlimited scans and checks; fixing is Picker Pro.",
  "author": {"name": "LINE & STONE", "email": "lineandstoneco@gmail.com", "url": "https://lineandstoneco.com"},
  "homepage": "https://lineandstoneco.com/tools/mcp/",
  "repository": {"type": "git", "url": "https://github.com/lineandstone/picker"},
  "icon": "icon.png",
  "server": {
    "type": "node",
    "entry_point": "bin/server.js",
    "mcp_config": {"command": "node", "args": ["${__dirname}/bin/server.js"],
      "env": {"LS_ICONS_DIR": "${user_config.download}", "PICKER_LICENSE": "${user_config.licence}"}}
  },
  "user_config": {
    "licence": {"type": "string", "title": "Picker or LINE & STONE licence code (optional)",
      "description": "Paste it here once, or just give it to your assistant later. Leave empty for the free plan.",
      "sensitive": True, "required": False},
    "download": {"type": "directory", "title": "Your LINE & STONE download (optional)",
      "description": "Only if you bought the full icon set and keep it outside Downloads: choose the unzipped folder.",
      "multiple": False, "required": False}
  },
  "tools": [
    {"name": "audit_icons", "description": "See which icon libraries your project mixes"},
    {"name": "unify_icons", "description": "Switch every icon to one library (preview first)"},
    {"name": "check_ui", "description": "Check a finished task against the project style, once"},
    {"name": "undo", "description": "Put back Picker's latest change, one per call"},
    {"name": "set_style", "description": "Set the project icon style (library, size, stroke)"},
    {"name": "search_icons", "description": "Find LINE & STONE icons by meaning"},
    {"name": "get_icon", "description": "Get one icon as SVG or React / Vue code"},
    {"name": "map_icons", "description": "Map other libraries' icon names to LINE & STONE"},
    {"name": "list_categories", "description": "List categories and what is unlocked"},
    {"name": "picker_status", "description": "Plan and licence state"},
    {"name": "picker_activate", "description": "Save your licence code on this computer"}
  ],
  "keywords": ["icons", "consistency", "design system", "lucide", "heroicons", "tabler", "phosphor", "material", "react", "vue"],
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
