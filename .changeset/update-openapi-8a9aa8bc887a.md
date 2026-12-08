---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`8a9aa8bc887a74dd000d9d2ea65e6e291096e489`.

Breaking: use `cf rulesets replace` instead of `cf rulesets update`, and
`cf rulesets entrypoint replace` instead of `cf rulesets entrypoint update`.
The old command names are no longer accepted. Update scripts to use the new
names; the underlying `PUT` endpoints and request bodies are unchanged.
