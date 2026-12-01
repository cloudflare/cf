---
"cf": minor
---

Run project setup when migrating a Wrangler project

`cf migrate`, and the migration that `cf dev`, `cf build` and `cf deploy` offer, now detect the project, migrate its Worker settings to `cloudflare.config.ts`, run project setup, then migrate its build settings for the bundler that setup chose. `--bundler` applies when setup doesn't require a bundler, and `--no-install` skips setup along with installs.
