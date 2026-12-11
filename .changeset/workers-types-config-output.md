---
"cf": minor
---

Add `--config` and `--output` options to `cf workers types`

Allow pointing `cf workers types` at an explicit Cloudflare configuration file with `--config` (`-c`) and writing the generated declaration file to a custom path with `--output` (`-o`). When omitted, `cf workers types` continues to discover the nearest `cloudflare.config.ts` and write `.cloudflare/types/index.d.ts` next to it.

```sh
cf workers types --config path/to/cloudflare.config.ts --output dist/env.d.ts
```
