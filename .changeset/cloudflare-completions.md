---
"cf": patch
---

Register shell completions for the `cloudflare` executable

`cf complete <shell>` printed a script that registered, and called back, only `cf`, so `cloudflare` (the name to use when another `cf` is on `PATH`) had no completion. The script now registers and calls back the name it was run as, and `cf complete <shell> --install` writes `cloudflare.<ext>` (and links `cloudflare.fish` in Fish) instead of `cf.<ext>`, so each name is installed separately and never touches the other program. The `cloudflare` bin is now its own small entry file that loads `cf`, so the name is known behind package-manager shims, and the Bash scripts for both names can be sourced in the same shell.
