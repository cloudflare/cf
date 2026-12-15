---
"cf": patch
---

Stop reporting a false config difference for Durable Object bindings to the Worker itself

`bindings.durableObject()` requires a `worker`, so a binding to a class in the same Worker was deployed with that Worker's name as its `script_name`. The remote config of a Worker last changed in the Cloudflare dashboard leaves it out, so `cf deploy` and `cf workers versions create` reported a difference and stopped in CI. cf now leaves `script_name` out when it names the Worker being deployed, which binds the same class.
