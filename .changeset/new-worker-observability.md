---
"cf": minor
---

Enable observability for new Workers created by `cf init`

The starter Worker now enables logs, Issues and traces with a 5% trace sampling rate. You can adjust these settings in `cloudflare.config.ts` before deploying. Existing projects are unchanged.
