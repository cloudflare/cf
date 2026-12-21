---
"cf": patch
---

Preserve Build Output created by delegated static-site builds

Keep valid Build Output emitted by Wrangler or another delegate instead of replacing it with a generically detected static source directory. Continue creating assets-only Build Output when the static-site build did not produce Build Output itself.
