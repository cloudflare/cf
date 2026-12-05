---
"cf": minor
---

Add `cf d1 import <database-id> --file <file>` and `cf d1 export <database-id> --output <file>`. Pass `--local` to use local D1 state and `--persist-to` to select its directory. Export a full SQL dump or filter it with `--table`, `--no-data`, or `--no-schema`.
