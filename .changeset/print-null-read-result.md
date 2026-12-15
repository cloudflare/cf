---
"cf": patch
---

Print `null` when a read command's API result is null

Commands such as `cf zero-trust access applications short-lived-certificates list` printed nothing to stdout and exited 0 when the API returned a null result, so piping them to `jq` failed. Read commands now print `null`, which is valid JSON. Commands that change something still print nothing for a null result.
