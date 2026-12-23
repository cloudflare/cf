---
"cf": patch
---

Redact more credentials in generated `--dry-run` previews

Generated commands now redact every API field marked sensitive in the request preview, including fields nested inside objects and arrays that previously printed in clear text, such as Hyperdrive `origin.access_client_secret`, custom hostname `ssl.custom_cert_bundle[].custom_key` and Realtime recording storage credentials.
