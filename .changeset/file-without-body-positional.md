---
"cf": patch
---

Accept `--file` without a body positional

`cf sql query --file query.sql` failed with "Not enough non-option arguments" unless a `<query>` positional was also passed, even though the file replaces the whole request body and the positional was ignored. A body field promoted to a positional is now optional when `--file` is given, and still required otherwise, including with `--body`. Help and command metadata show it as optional.
