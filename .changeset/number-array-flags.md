---
"cf": patch
---

Send repeated numeric flags as numbers

Flags for arrays of numbers, such as `--vector` on `cf vectorize vectors query`,
now send each value as a JSON number instead of a string.
