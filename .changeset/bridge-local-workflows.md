---
"cf": patch
---

Bridge dev registry storage candidates for `--local` Workflows discovery

`cf workflows ... --local` commands now discover running Workflows hosted in a `cf dev` session. Development servers running without explicit Miniflare shared storage configuration are bridged into the dev registry during `--local` execution and cleaned up on command completion.
