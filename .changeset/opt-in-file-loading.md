---
"cf": minor
---

Remove automatic `@file` loading from request values

Ordinary flags now pass leading `@` characters through literally, including
`--params` on `cf workflows instances create`. Pass inline JSON to `--body` and
structured JSON flags. For example, use `--body '{"params":{"key":"value"}}'`
to send an object to a workflow. On commands that accept JSON string bodies,
use `--body '"@example"'` to send the string `@example`.

Dedicated file inputs, such as `--file <path>` on upload commands, still accept
files.
