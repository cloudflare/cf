---
"cf": patch
---

Preserve the installed `cf` binary when `cf update` is interrupted

Avoid forwarding duplicate `SIGINT` signals to package managers and disable `SIGKILL` escalation during `cf update`, so package managers such as npm can roll back retired binaries cleanly on `Ctrl+C` or terminal close. Also print the manual reinstall command if an update is interrupted.
