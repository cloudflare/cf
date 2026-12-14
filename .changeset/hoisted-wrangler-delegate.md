---
"cf": patch
---

Find a Wrangler delegate hoisted to the workspace root

`cf build`, `cf dev` and `cf deploy` looked for Wrangler only in the project's own `node_modules`, so a Worker in a workspace that hoists dependencies (npm's default layout, or pnpm's hoisted linker) failed with "wrangler is declared … but is not installed" even though Wrangler was installed at the workspace root. cf now searches the project's `node_modules` and each parent's up to the detected workspace root, preferring the nearest copy, as it already does for Vite. Installations in a parent directory outside the workspace are still ignored.
