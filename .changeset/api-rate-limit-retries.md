---
"cf": patch
---

Retry Cloudflare API rate limits for safe reads only

Remote API commands retry rate-limited reads at most twice, with a ten-second total backoff budget. Longer server delays return the 429 without retrying early, and mutations are never replayed. Set `CLOUDFLARE_API_RETRY=0` when a wrapper manages its own retry budget.
