---
"cf": patch
---

Accept `@cf/...` presets for `cf vectorize create --index-config-preset`

Flags whose listed choices start with `@` now take those choices literally
instead of reading them as `@path/to/file` references, so
`--index-config-preset @cf/baai/bge-base-en-v1.5` no longer fails with
`ENOENT`.
