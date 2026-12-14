---
"cf": patch
---

Require JSON bodies for raw object unions

Reject missing `--body` when every `anyOf` alternative requires fields. Redact schema-annotated secrets from raw JSON in dry-run previews.
