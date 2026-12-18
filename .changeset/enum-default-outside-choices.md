---
"cf": patch
---

Fix create commands that always failed on an empty enum default

`cf logpush account-jobs create` and `cf load-balancers account create` rejected every invocation with `Invalid values: Argument: kind, Given: "", Choices: "edge"` (and the same for `--steering-policy`), even with `--body`. The API allows these fields to be empty or omitted, but the generator dropped `""` from the allowed values while keeping it as the default. Enum flags no longer get a default outside their choices, so an omitted flag is left out of the request.
