---
"cf": patch
---

Preview an existing Wrangler project without migrating it

`cf deploy --dry-run` builds the Worker with the project's installed Wrangler and reports its bindings. `cf workers triggers deploy --dry-run` previews its routes and schedules. Both commands leave the checkout alone. Real deployments still require migration.
