---
"cf": patch
---

Make `--dry-run` show the request a generated command actually sends

A generated command's `--dry-run` output now matches the request the command sends without it. For example, `cf kv keys put --body hello --dry-run` now shows `hello` in the `value` field the command sends it in, not in a `body` field. Fields the command always adds are included, query values are shown as sent, and `CLOUDFLARE_API_BASE_URL` and `CLOUDFLARE_ZONE_ID` apply as they do for the real command.

A dry run also fails where the real command would, such as when an upload file can't be read or no zone is given. An uploaded file shows as its path and size, such as `"<pics/photo.png (48213 bytes)>"`, so it can't be mistaken for text sent as written.
