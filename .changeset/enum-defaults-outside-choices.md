---
"cf": patch
---

Fix `cf logpush account-jobs create` and `cf load-balancers account create` rejecting every call

Both commands failed with `Invalid values` before sending a request, because `--kind` and `--steering-policy` defaulted to an empty value that is not one of their choices. An omitted flag now leaves the field out of the request, so the API applies its own default.
