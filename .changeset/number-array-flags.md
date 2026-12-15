---
"cf": patch
---

Send number array flags as JSON numbers

Flags for request-body arrays of numbers, such as `cf vectorize vectors query --vector 0.1 0.2 0.3`, were parsed as strings and sent as `["0.1","0.2","0.3"]`, which the API rejects. They are now parsed and sent as numbers, and, like single number flags, reject values that are not finite numbers before a request or dry run.
