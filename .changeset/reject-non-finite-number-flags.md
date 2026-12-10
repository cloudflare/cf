---
"cf": patch
---

Reject non-numeric values for number flags

A number flag given a non-numeric or infinite value, such as `--per-page abc`
or `--per-page Infinity`, now fails before any request or dry run with an
error naming the flag. Previously the value was parsed as `NaN` or `Infinity`
and sent anyway: as `NaN` or `Infinity` in a query string, or as `null` in a
JSON body. Repeating a number flag is also an error, rather than sending an
array.
