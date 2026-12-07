---
"cf": patch
---

Preview local requests in `--local --dry-run`

Dry runs no longer ignore `--local`. They show the local explorer path and the
state directory instead of the remote API URL, and they fail with the same
"no local equivalent" error as a real run when the local runtime has no
matching route.
