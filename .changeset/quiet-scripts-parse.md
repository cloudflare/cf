---
"cf": minor
---

Emit JSON errors automatically for agents and non-interactive sessions

Emit a structured failure record on stderr without changing successful stdout or exit codes. API failures include the HTTP status, API error codes, and supplementary messages when available.

Detected agents do not get prompted for missing required flags, generated delete confirmations, or approval to replace an active traffic split during deploy, even when running in a terminal.

When parsing a failure, read only the last non-empty line of stderr as JSON. Earlier lines can contain plain-text warnings, progress, or subprocess output.
