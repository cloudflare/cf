---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`ac1818b346eda5d52ce15ba63cd940fa820bbda8`.

**Breaking:** Replace `cf firewall payload-logging update` with
`cf firewall payload-logging replace` in scripts and automation. The old
command has no alias. The command flags and API request are unchanged.
