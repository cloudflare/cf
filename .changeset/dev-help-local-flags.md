---
"cf": patch
---

Hide `--local` and `--persist-to` from `cf dev --help`

`cf dev` rejects these cf flags, so its help no longer lists them. For
Wrangler-based projects, pass `--persist-to` to the dev server after `--`,
for example `cf dev -- --persist-to=./local-state`. With the Cloudflare Vite
plugin, set up local persistence in `vite.config.ts`.
