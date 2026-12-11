---
"cf": patch
---

Make CLI prompts handle cancellation consistently and fail with guidance when a non-interactive workflow requires input with no configured fallback. Reject selections with no available choices, and avoid waiting for terminal input when a secret is missing in CI.
