---
"cf": patch
---

Fix `cf update` leaving the global install without `cf` commands when interrupted

Pressing Ctrl+C during `cf update` no longer sends the package manager a second SIGINT on top of the one the terminal already delivers, so it can finish rolling back instead of exiting midway. Press Ctrl+C again to force it to stop.
