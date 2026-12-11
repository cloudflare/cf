---
"cf": patch
---

Use API form field names in multipart `--dry-run` previews

Generated multipart commands previously emitted CLI flag names (such as `require-signed-urls` or `commit-message`) as keys in `--dry-run` `body` output even though live requests append the API form field names (such as `requireSignedURLs` or `commit_message`).

Dry-run previews now map each multipart flag and file flag to its wire form field name while continuing to read values from the CLI flags, keeping previews aligned with the requests sent.
