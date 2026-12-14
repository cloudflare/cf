---
"cf": patch
---

Support Node.js 22.19.0 and later

cf now supports Node.js 22.19.0 and every later release, matching Wrangler.
Previously it required at least 22.23.0, 24.22.0, or 26.12.0 and excluded
newer majors, which ruled out releases that run cf correctly.

Projects created with `cf init` require Node.js 22.19.0, 24.11.0, or 26.0.0
and later, because Vite+ requires at least 24.11.0 on Node.js 24.
