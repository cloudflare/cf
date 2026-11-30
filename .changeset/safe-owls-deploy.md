---
"cf": patch
---

Skip project files by default when deploying a static directory.

`cf deploy`, `cf previews deploy`, and `cf workers versions create` use the same ignore rules as a scaffolded project when given a directory without an `.assetsignore`. When those defaults skip assets, the CLI shows the rules and the number of skipped paths. Add your own `.assetsignore`, even an empty one, to replace the defaults. Set `DEBUG=1` to see individual skipped paths.
