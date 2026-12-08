---
"cf": patch
---

Hide `--local` and `--persist-to` from `cf dev --help`

`cf dev` rejects these cf flags, so its help no longer lists them. To pass a flag such as `--persist-to` to the dev server, put it after `--`, for example `cf dev -- --persist-to=./local-state`.
