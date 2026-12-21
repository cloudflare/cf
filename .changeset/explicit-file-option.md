---
"cf": minor
---

Load CLI option values from files using `:file`.

For example, use `--body:file request.json` in place of an inline JSON body.
Options that already take paths keep their existing syntax, and a leading `@`
in a literal value is unchanged.
