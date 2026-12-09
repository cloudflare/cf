---
"cf": minor
---

Add `--json-errors` for scripting

Emit a structured failure record on stderr without changing successful stdout or exit codes. API failures include the HTTP status, API error codes, and supplementary messages when available.
