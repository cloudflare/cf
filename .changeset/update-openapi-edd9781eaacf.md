---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`edd9781eaacf1f8e98335872fd4a12bd62c20e39`.

**Breaking:** Replace `cf cloudforce-one priority-intelligence profile update`
with `cf cloudforce-one priority-intelligence profile replace` in scripts. The
old name is no longer accepted.

`cf zero-trust access users revoke --devices` now sends `devices` in the JSON
request body instead of the query string. When using `--body`, include `devices`
in the supplied JSON instead of passing it as a separate flag.
