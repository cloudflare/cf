---
"cf": patch
---

Expose the zone selector in `cf tools` schemas

Tool definitions for generated API commands whose path takes a zone from `--zone`, such as `cf_dns_records_list`, now include an optional `zone` input that takes a zone ID or domain name. Leaving it out still uses the zone configured in the environment, or the account for commands that run against either an account or a zone.
