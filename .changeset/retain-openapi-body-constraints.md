---
"cf": patch
---

Honor OpenAPI request body constraints in generated commands.

Require explicit values for required boolean literals, retain required empty objects when assembling a request from flags, and require `--body` and redact sensitive fields for raw JSON object unions with required fields.
