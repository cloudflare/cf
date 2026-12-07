---
"cf": patch
---

Use `cloudflare:workers` exports in the `cf init` starter test

New Worker projects use `exports.default.fetch()` to test their Worker instead of the deprecated `SELF` API from `cloudflare:test`.
