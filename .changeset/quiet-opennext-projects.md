---
"cf": minor
---

Reject unsupported OpenNext builds before project setup

Breaking change: `cf` now rejects unsupported OpenNext build paths before changing project files. Migrate to vinext to build with `cf`. Deployments using valid prebuilt artifacts still work.
