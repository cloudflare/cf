---
"cf": minor
---

Allow `cf workers versions create --force` to override remote changes in CI

When a Worker has conflicting remote changes, version uploads still stop by default in CI. After reviewing the changes, pass `--force` or `-f` to upload a version without deploying it or shifting traffic. The error now points to this option instead of suggesting that you remove an unavailable `--strict` flag.
