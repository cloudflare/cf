---
"cf": patch
---

Migrate a Wrangler config during project setup

`cf migrate` now migrates a Wrangler config as part of project setup, and no longer stops when the Git worktree has uncommitted changes. A framework's entry point replaces a Wrangler `main` that points at build output cf no longer produces, such as Nitro's `.output/server/index.mjs`.
