---
"cf": minor
---

Skip setup's questions with `cf migrate --force`

`cf migrate --force` now skips setup's questions and uses the detected settings, as `--force` skips confirmation in other cf commands. Without a terminal, setup already goes ahead without asking.
