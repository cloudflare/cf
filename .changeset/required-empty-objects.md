---
"cf": patch
---

Preserve required empty request objects

Keep required top-level objects such as `ip: {}` when assembling requests from flags, without retaining empty optional descendants.
