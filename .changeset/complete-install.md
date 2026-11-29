---
"cf": minor
---

Add `cf complete <shell> --install`

Write the shell completion script to cf's config directory so your shell can
load the file instead of running `cf complete` on every startup, which cost
roughly 250ms per shell. bash, zsh, and PowerShell get an rc line that skips a
missing file; fish gets a symlink into its autoloaded completions directory.
Pressing TAB keeps installed scripts current after cf upgrades.

```sh
cf complete zsh --install
# then add the printed line to ~/.zshrc, e.g. on Linux
# (macOS uses ~/Library/Preferences/cloudflare):
if [ -f ~/.config/cloudflare/completions/cf.zsh ]; then source ~/.config/cloudflare/completions/cf.zsh; fi
```
