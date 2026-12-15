---
"cf": patch
---

Stop advertising `--profile` in help for auth commands that reject it

`cf auth login`, `logout`, `list`, `create`, `delete`, `activate` and `deactivate` listed the global `--profile` flag in their `--help` output even though each command fails with a usage error when it is passed. Their help no longer shows the flag; passing it still fails with the same error. `cf auth whoami`, `cf auth scopes` and API commands still accept and list `--profile`.
