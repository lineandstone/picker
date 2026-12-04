# Security policy

## Supported versions

| Version | Supported |
|---|---|
| 1.0 beta (`@lineandstone/icons-mcp@next`) | Yes |
| 0.3.x (`@lineandstone/icons-mcp@latest` until 1.0) | Yes, until 1.0 is released |
| < 0.3 | No |

## Reporting a vulnerability

Please report security issues **privately** by email to **lineandstoneco@gmail.com** (subject: "Security: Picker"). Do not open a public issue for a suspected vulnerability.

Include what you found, how to reproduce it and the version you used. You will get a reply within 5 working days. Once a fix is released, we will credit you in the release notes if you wish.

## Scope

Picker runs locally over stdio and has no runtime dependencies. It reads your project files to find icon imports; the scan happens on your computer and your code is never sent anywhere.

Only the unify feature uses the network: it sends icon names, their libraries, the target library, a random install ID, the Picker version and (if you have one) your licence code to the Picker server over HTTPS. Searching and inserting LINE & STONE icons works offline.

Picker writes only: its own config file (`~/.config/picker/config.json`: install ID, saved licence code, remembered target library per project), the icon edits you confirm, and, through the optional `setup` command, the MCP config files of the apps you choose (backed up first).

Reports about sending code or file contents off the computer, reading or writing outside those locations, licence codes leaking, or running code are especially welcome.
