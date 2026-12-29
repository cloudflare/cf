---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`d24fd0cc8112a8f98ce89cf5c320db39927f57da`.

- Add `--startup-options` to `cf hyperdrive edit` and `cf hyperdrive replace` to set session variables for origin database connections.
- Add `--aws-role-role-arn` and `--aws-role-sts-region` to `cf ai-gateway gateways providers update`.
- Document that `--secret` on `cf ai-gateway gateways providers create` and `update` does not store the key. Create or update the secret in Secrets Store first; the request checks the key against it.
- Redact `cookies` in `cf request-tracers traces create --dry-run` output.
