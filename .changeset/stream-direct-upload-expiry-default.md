---
"cf": patch
---

Stop sending an invalid default `expiry` from `cf stream videos direct-upload create`

The API schema's default for `expiry` is the text `Now + 30 minutes`, not a timestamp, so requests without `--expiry` were rejected. The generator now ignores a `date` or `date-time` default that isn't a valid RFC 3339 value, so the field is omitted unless you pass `--expiry`.
