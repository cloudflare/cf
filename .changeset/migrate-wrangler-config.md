---
"cf": minor
---

Refine the `cf migrate` options

`cf migrate` now takes the Wrangler config as `--wrangler-config <file>` instead of a positional argument, and still uses the one in the current directory without it. `--bundler` and `--no-install` are removed: it always installs what the project needs, and uses the bundler that project setup requires, or the detected one.
