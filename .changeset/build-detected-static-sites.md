---
"cf": patch
---

Deploy static sites that autoconfig detects, such as a static Astro site

`cf build` and `cf deploy` now deploy the files a detected static site builds as an assets-only Worker, instead of failing with "No Build Output found".
