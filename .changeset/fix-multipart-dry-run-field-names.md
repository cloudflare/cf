---
"cf": patch
---

Use API form field names in multipart `--dry-run` previews

`--dry-run` for commands that send form data, such as `cf images create` and `cf pages deployments create`, now shows values from flags like `--require-signed-urls` and `--commit-message` under the field names the API receives (`requireSignedURLs`, `commit_message`). The requests themselves are unchanged.
