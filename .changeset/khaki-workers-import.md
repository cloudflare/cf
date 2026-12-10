---
"cf": minor
---

Import a deployed Worker with `cf init --from-dash`

Run `cf init --from-dash my-worker` to download the Worker into a new local project, or pass a different empty destination with `cf init ./local-project --from-dash my-worker`. The command fetches the Worker directly from the Cloudflare API and generates its local configuration without running Wrangler or changing the remote Worker.
