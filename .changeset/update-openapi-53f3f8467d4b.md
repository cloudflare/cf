---
"cf": minor
---

Update generated commands to Cloudflare API schemas revision
`53f3f8467d4b2ee87fd90479a478735f4d287459`.

- Create AI Gateway provider configurations with individual flags or optional raw JSON via `--body`. Use `--secret` to store a new API key. For AWS Bedrock, use `--provider-slug aws-bedrock` with `--aws-role-role-arn` and `--aws-role-sts-region`.
- **Breaking:** Replace `cf zero-trust access infrastructure ssh-ca list` with `cf zero-trust access infrastructure ssh-ca get`. Update scripts to expect one CA object instead of a list and handle a 404 when no CA exists. Use `ssh-ca delete` without a certificate ID to delete the account's CA.
- **Breaking:** Remove `--ai-bots-migration-opt-out` from scripts that call `cf bot-management update`; the API no longer accepts this setting.
