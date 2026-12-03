---
"cf": minor
---

Set up existing projects the same way in `cf migrate`, `cf dev`, `cf build` and `cf deploy`

`cf migrate` now sets up any existing project, with or without a Wrangler config. `cf dev`, `cf build` and `cf deploy` run the same setup when a project isn't set up yet, without their own "Run cf migrate before continuing?" question, and without a terminal they go ahead instead of stopping. Uncommitted Git changes are named in the setup question rather than stopping `cf migrate`. `cf init` only creates new projects: in a folder that already has files, it points to `cf migrate`.
