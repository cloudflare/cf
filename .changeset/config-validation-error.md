---
"cf": patch
---

Report an invalid `cloudflare.config.ts` in the same format as the Vite plugin and Wrangler

Each problem is now shown as a `✖` message followed by its `→ at` path, under an ``Invalid `cloudflare.config.ts`:`` heading, instead of as a `- path: message` list. `@cloudflare/config` now formats these errors itself, so cf, the Vite plugin, the Vitest plugin and Wrangler all show the same message.
