---
"cf": minor
---

Add Durable Object code update flags to `cf deploy`

`cf deploy` now accepts `--durable-objects-code-update-mode` and `--durable-objects-code-update-max-delay`, matching `cf workers deployments create`. `immediate` resets active Durable Objects and applies the new code right away. `deferred` lets them keep running their current code until they hibernate or the maximum delay passes. When the flags are omitted, the API's default strategy applies.
