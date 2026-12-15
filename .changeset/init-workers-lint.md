---
"cf": minor
---

Use the Workers lint preset in new `cf init` projects

The generated `check` script now catches mistakes such as an unhandled promise before a Worker returns a response. `cf init` shows how to run it with your package manager before deploying. The starter also updates Vite+ from 1.4.0 to 1.10.0 and Vitest from 5.0.5 to 5.1.2. Existing projects are unchanged.
