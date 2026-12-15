---
"cf": minor
---

Use the Workers lint preset in new `cf init` projects

The generated `check` script now catches mistakes such as an unhandled promise before a Worker returns a response. `cf init` shows how to run it with your package manager before deploying. Existing projects are unchanged.
