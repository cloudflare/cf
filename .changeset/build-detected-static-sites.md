---
"cf": patch
---

Deploy static sites that autoconfig detects, such as a static Astro site

`cf build` now writes the files a detected static site builds as assets-only Build Output, so `cf deploy` deploys them as an assets-only Worker instead of failing with "No Build Output found".
