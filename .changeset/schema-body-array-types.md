---
"cf": patch
---

Report array request-body types in `cf schema`

Array fields such as `events` in `cf queues subscriptions create` and `edit` now report `type: "array"` and their item type. This changes only schema output, not how flags are parsed or requests are sent.
