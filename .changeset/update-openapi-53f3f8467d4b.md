---
"cf": major
---

Update the generated command surface for Cloudflare API schemas revision
`53f3f8467d4b2ee87fd90479a478735f4d287459`.

- Replace `cf zero-trust access infrastructure ssh-ca list` with `cf zero-trust access infrastructure ssh-ca get`. Update consumers to expect a single CA instead of a list, and handle a 404 when the account has no CA. Run `ssh-ca delete` without a certificate ID to delete the account's CA.
- Migrate `cf ai-gateway gateways providers create <gateway-id>` from individual body flags to `--body` with a JSON object. For a stored key, include `alias`, `default_config`, and `provider_slug`; use the API's snake_case field names for optional settings such as `rate_limit` and `rate_limit_period`. For an AWS IAM role, set `provider_slug` to `aws-bedrock` and supply `aws_role` with `role_arn` and `sts_region`.
- Remove `--ai-bots-migration-opt-out` from `cf bot-management update`. Remove the retired flag from scripts that call this command.
