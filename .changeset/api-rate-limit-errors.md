---
"cf": patch
---

Report actionable Cloudflare API rate-limit errors

HTTP 429 errors show a retry hint in the terminal. Redirected stderr receives a compact JSON error record with API diagnostics, server retry timing, and request identifiers when available. Stdout and the failure exit status are unchanged.
