---
"cf": minor
---

Show accepted API token permissions in command schemas, help and 403 errors

Use `cf schema <command>` to see which API token permission groups an operation accepts under `permissions.anyOf`. When the API specification provides this information, `cf` also shows it in `--help` and matching HTTP 403 responses, including `error.permissions.anyOf` in JSON. These groups are not OAuth scope IDs.
