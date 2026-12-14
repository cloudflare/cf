---
"cf": patch
---

Generate flags for compatible `anyOf` request bodies

Use field flags for supported object alternatives instead of writing a full JSON body. If the flags do not produce an allowed shape, `cf` reports the missing or invalid fields. `--body` remains available for requests that flags cannot express.
