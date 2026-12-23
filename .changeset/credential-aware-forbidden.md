---
"cf": patch
---

Tailor HTTP 403 hints to the credentials used by the command

OAuth users now get commands to check the selected profile's accounts and scopes. API token users see which environment variable took precedence. When available, the Ray ID appears in the error and as `error.cfRay` in JSON.
