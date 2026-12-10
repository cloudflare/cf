---
"cf": patch
---

Redact secret values in `cf secrets-store secrets create --dry-run`

Dry runs now hide sensitive fields in each item of an array request body while leaving non-sensitive fields, such as secret names, visible.
