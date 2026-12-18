---
"cf": patch
---

Preview the request a generated command sends in `--dry-run`

A generated command's `--dry-run` now prints the request the command would send, built by the same code as a real run, instead of a separately built preview that could differ from it. `--body` and `--file` show in the form field the request uses (`file` for `cf images create`), constant fields the request always includes are shown, and query parameters show as the strings sent. Uploaded files show as `"<contents of path>"`. The URL uses the configured API base URL, and `CLOUDFLARE_ZONE_ID` applies. A dry run now fails like the real command when an upload file can't be read or no zone is given.
