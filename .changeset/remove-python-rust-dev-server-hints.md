---
"cf": patch
---

Stop suggesting Python and Rust dev servers that don't exist

When no dev server is installed, `cf dev`, `cf build` and `cf deploy` no longer
suggest `cloudflare-py-dev-server` or `cloudflare-rs-dev-server`, and no longer
look for them in `pyproject.toml` or `Cargo.toml`. Neither package is published.
