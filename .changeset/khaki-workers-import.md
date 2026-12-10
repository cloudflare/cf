---
"cf": minor
---

Import a deployed Worker with `cf init --from-dash`

Run `cf init --from-dash my-worker` to download the Worker into a new local project, or pass a different empty destination with `cf init ./local-project --from-dash my-worker`. The command converts the downloaded Wrangler configuration for `cf` without deploying or changing the remote Worker.
