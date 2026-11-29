---
"cf": patch
---

Hide `--local` and `--persist-to` from `cf dev --help`

`cf dev` rejects both flags, so its help no longer lists them under global flags.
