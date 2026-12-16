---
"cf": patch
---

Accept `cf sql query --file` without a query argument

`cf sql query --file query.sql` failed with "Not enough non-option arguments" because the `<query>` argument was always required, even though the file is sent as the whole request body. The argument is now optional when `--file` is given and still required otherwise, including with `--body`.
