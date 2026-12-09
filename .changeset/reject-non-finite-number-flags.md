---
"cf": patch
---

Reject non-numeric values for number flags of generated commands

A number flag given a non-numeric or infinite value, such as `--per-page abc`
or `--per-page Infinity`, now fails before any request or dry run with an
error naming the flag. Previously it was parsed as `NaN` or `Infinity`, which
the request sent as `null` in a JSON body, where an API could silently apply
its default. Repeating a number flag is also an error, rather than sending
an array.
