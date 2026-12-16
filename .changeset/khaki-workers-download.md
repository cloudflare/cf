---
"cf": minor
---

Download a deployed Worker with `cf init --download`

Run `cf init --download my-worker` to download the Worker into a new local project, or pass a different empty destination with `cf init ./local-project --download my-worker`. The command fetches the Worker directly from the Cloudflare API and writes `cloudflare.config.ts` without running Wrangler or changing the remote Worker.

Downloads require a single active ES module version and do not support Python Workers, static assets, container-backed Durable Objects, or Node.js compatibility v1. Secret values are not downloaded.
