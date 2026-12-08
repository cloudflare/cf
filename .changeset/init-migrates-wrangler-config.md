---
"cf": patch
---

Migrate a Wrangler config when `cf init` sets up an existing project

When `cf init` sets up an existing Wrangler project, it now offers to migrate the project's Wrangler config to `cloudflare.config.ts` first, so the project keeps its bindings and settings instead of getting defaults. When it can't go ahead, for example without a terminal or with several Wrangler configs, it stops and says which `cf migrate` command to run.
