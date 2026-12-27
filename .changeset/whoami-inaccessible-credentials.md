---
"cf": patch
---

Report inaccessible stored credentials in `cf auth whoami` instead of "Not logged in"

When the stored credential file exists but cannot be read, whoami now
names the path and the read failure instead of claiming the user is not
logged in.
