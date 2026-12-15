---
"cf": patch
---

Print API warnings even when requests succeed

Surface API response `messages` on stderr without changing the JSON payload
on stdout. Warnings remain visible with `--quiet`.
