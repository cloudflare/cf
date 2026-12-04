---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`499383a59d1a5cd801743d43cfec8f291b8e1375`.

Breaking changes for scripts:

- Replace `cf tunnels hostnames create|delete|edit|get|list` with the corresponding `cf mesh nodes hostnames` or `cf zero-trust devices hostnames` subcommand, according to the tunnel type.
- Replace `cf magic-transit ipsec-tunnels psk-generate` with `cf magic-transit ipsec-tunnels psk generate`, and `psk-set` with `psk bulk-set`.
- Replace `cf magic-transit routes empty` with `cf magic-transit routes bulk-delete`.
- Remove `--site-insights-sharing-enabled` from `cf bot-management update` invocations; this flag is no longer available.
