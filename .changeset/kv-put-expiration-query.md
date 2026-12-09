---
"cf": patch
---

Send query flags such as `--expiration-ttl` and `--expiration` with `--file` and multipart uploads. `cf kv keys put` with `--file` or `--metadata`, and `cf vectorize vectors insert`/`upsert` with `--file`, previously dropped them from the request.
