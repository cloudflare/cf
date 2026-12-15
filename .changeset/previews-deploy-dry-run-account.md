---
"cf": patch
---

Check the Build Output in `cf previews deploy --dry-run`

`cf previews deploy --dry-run` used to print a generic preview and exit 0 without reading the Build Output. It now builds the project, then runs the same Build Output checks as a real deploy without resolving credentials or making API requests, so it fails when `CLOUDFLARE_ACCOUNT_ID` differs from the account recorded in the Build Output.
