---
"cf": patch
---

Complete global flags after a subcommand

Shell completion offered global flags such as `--zone`, `--profile` and `--quiet` only at the root, so `cf dns records list --zo<TAB>` suggested nothing even though the command accepts `--zone`. Completion now offers the global flags on every command, alongside its own flags.
