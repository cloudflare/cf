---
"cf": patch
---

Hide unsupported local flags from `cf dev --help`

`cf dev --help` no longer lists `--local` and `--persist-to`, which `cf dev` rejects. The help now states that local simulation is not supported by this command.
