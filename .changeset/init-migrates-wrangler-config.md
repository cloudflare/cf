---
"cf": patch
---

Migrate a Wrangler config when `cf init` sets up an existing project

`cf init` in a directory that already has files now runs the same setup as `cf dev` and `cf build`. In a Wrangler project it offers to migrate the Wrangler config first, instead of replacing the project's settings with defaults. When it can't go ahead, for example without a terminal or with several Wrangler configs, it stops and says which `cf migrate` command to run.
