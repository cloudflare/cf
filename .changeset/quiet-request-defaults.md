---
"cf": patch
---

Stop sending default values for omitted API inputs

Generated commands show optional defaults in help but leave omitted inputs out of requests, including Stream direct uploads with no expiry. Required inputs must be supplied even if the schema or Forge declares a default. For example, commands that previously filled in the AI Search namespace now need an explicit `--namespace default` to use that namespace.
