---
"cf": patch
---

Find Wrangler from a Worker subdirectory without its own `package.json`

`cf build`, `cf dev` and `cf deploy` now read the nearest `package.json` above the directory when it has none, and look for the installed Wrangler up to that package. The search stops at the repository root.
