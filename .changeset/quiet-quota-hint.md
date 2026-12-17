---
"cf": patch
---

Stop suggesting token permission changes when a Worker upload hits the account limit

When `cf deploy` or `cf previews deploy` fails with Workers error 10037 (HTTP 403),
cf now shows the original API error without a misleading token permissions hint.
This applies to both human-readable and JSON errors.
