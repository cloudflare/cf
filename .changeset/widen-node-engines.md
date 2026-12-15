---
"cf": patch
---

Support Node.js 22.19.0 and later

cf now supports Node.js 22.19.0 and every later release, matching Wrangler.
Previously it required at least 22.23.0, 24.22.0, or 26.12.0 and excluded
newer majors, which ruled out releases that run cf correctly.

Projects created with `cf init` require Node.js `^22.19.0 || ^24.11.0 || >=26.0.0`.
This combines cf's minimum of 22.19.0 with Vite+'s minimum of 24.11.0 on the
Node.js 24 line.
