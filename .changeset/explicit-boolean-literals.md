---
"cf": patch
---

Require explicit boolean literals in request bodies

When an API requires a specific boolean, require the caller to supply it explicitly through a flag or `--body` rather than filling it in automatically.
