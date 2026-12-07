---
"cf": minor
---

Require opt-in for `@file` loading on request field flags

Flags that accept text now keep leading `@` characters literal by default.
JSON `--body` and structured JSON field flags take inline JSON. Update existing `--body @file` calls to pass the file's
contents as JSON on the command line. Forge fields
that declare `fromFile` continue to load files, as in
`cf workflows instances create my-workflow --params @payload.json`.
Commands with dedicated file inputs, including `--file <path>` on upload
commands, still accept files.
