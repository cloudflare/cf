---
"cf": patch
---

Skip project files by default when deploying a static directory.

`cf deploy`, `cf previews deploy`, and `cf workers versions create` use the same ignore rules as a scaffolded project when given a directory without an `.assetsignore`. When those defaults skip assets, the CLI shows the rules and the number of skipped paths. Add your own `.assetsignore`, even an empty one, to replace the defaults. Set `DEBUG=1` to see individual skipped paths.

Rules such as `/functions`, `/_worker.js`, `/_routes.json`, `/package.json`, and `/tsconfig.json` are relative to the directory you pass. Use a custom `.assetsignore` if those names are intentional static content. If you need server-side code, omit the directory and use a delegated build instead.
