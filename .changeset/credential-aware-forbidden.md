---
"cf": patch
---

Tailor HTTP 403 hints to the credentials used by the command

OAuth users now get commands to check account access and list all scopes granted to the selected profile. API token users see which environment variable took precedence. When available, the Ray ID appears in the error and as `error.cfRay` in JSON.
