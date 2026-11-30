---
"cf": patch
---

Remove unused `blake3-wasm` runtime dependency

`@cloudflare/deploy-helpers` switched to `@cloudflare/workers-utils/asset-hash`
(inlined `hash-wasm`), so `cf` no longer needs `blake3-wasm` at runtime or in
its bundle externals.
