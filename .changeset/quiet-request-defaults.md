---
"cf": major
---

Stop sending default values for omitted API inputs

Generated commands show optional defaults in help but leave omitted inputs out of requests, including Stream direct uploads with no expiry.

**Breaking change:** Required inputs must now be supplied even when the schema or Forge declares a default. Add `--namespace default` to AI Search invocations that previously relied on the implicit namespace. If a script relies on `cf` sending an optional default rather than leaving it up to the API, pass that value explicitly too.
