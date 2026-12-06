---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`4f22ea7c0d279a3b0e4903c04b851d383fc10771`.

Breaking change: Rename `cf stream webhooks update` to `cf stream webhooks replace`.
There is no alias for the old name. Update scripts to use the new command name;
the flags and API endpoint are unchanged.
