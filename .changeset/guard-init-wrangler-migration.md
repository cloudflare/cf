---
"cf": patch
---

Check for Wrangler configuration before setting up an existing project with `cf init`.

If you accept migration, `cf init` migrates your Wrangler config instead of generating a new config that can omit your bindings. If you decline or cannot answer a prompt, run `cf migrate` explicitly or continue using Wrangler.
