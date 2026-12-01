---
"cf": patch
---

Send query flags with `--file` uploads

Commands that upload a request body with `--file` dropped their query flags,
which were only sent with `--body`. `cf vectorize vectors insert` and `upsert`
now send `--unparsable-behavior`, and `cf kv keys put` sends `--expiration`
and `--expiration-ttl`, when the value comes from `--file` or is sent with
`--metadata`.
