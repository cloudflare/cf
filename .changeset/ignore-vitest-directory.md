---
"cf": patch
---

Ignore Vitest's `.vitest/` directory in new projects

`cf init` now adds `.vitest/` to the generated `.gitignore`, so reports and attachments written by Vitest 5 reporters no longer show up as untracked files.
