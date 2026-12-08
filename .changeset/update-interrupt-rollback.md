---
"cf": patch
---

Preserve the installed `cf` binary when `cf self-update` is interrupted

Press Ctrl+C to cancel an update and let the package manager finish cleaning up. If `cf` is unavailable afterward, use the printed reinstall command. Healthy global npm installations no longer reinstall the version they already have.
