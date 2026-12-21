---
"cf": patch
---

Show request headers in generated `--dry-run` previews

Generated commands that send a header from one of their flags, such as
`--if-match`, now list it under `headers` in the dry-run preview, so the
preview matches the request that would be sent. Values of headers the API
schema marks as sensitive are shown as `<redacted>`.
