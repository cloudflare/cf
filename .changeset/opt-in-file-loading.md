---
"cf": minor
---

Remove `@file` loading from CLI argument values

String inputs now pass leading `@` characters through literally, including
`--params` on `cf workflows instances create`.
Pass inline JSON to `--body` and structured JSON flags. Use
`--body '{"params":{"key":"value"}}'` to send an object to a workflow. On
commands that accept JSON string bodies, `--body '"@example"'` sends the
string `@example`.

Supply inline JSON to Registrar `--contacts` and Observability `--filters`.
Binary multipart field flags now take plain file paths, as in
`cf ai to-markdown --files first.html second.pdf`. Use `--file <path>`
for the primary payload.
