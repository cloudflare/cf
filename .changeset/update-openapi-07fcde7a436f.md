---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`07fcde7a436f7bbdd9acf8f4afd39ff74674c803`.

Breaking CLI changes: the old command paths are no longer available. Update
scripts to use the following replacements:

- `cf queues consumers update` → `cf queues consumers replace`.
- Under `cf pay-per-crawl zones`, replace `get-can-be-enabled`,
  `query-can-be-enabled`, and `set-can-be-enabled` with `eligibility get`,
  `eligibility bulk-get`, and `eligibility bulk-edit`, respectively.
- Under `cf pay-per-use zones`, replace `get-configuration` and
  `update-configuration` with `configuration get` and `configuration edit`,
  and replace `get-can-be-enabled` and `set-can-be-enabled` with
  `eligibility get` and `eligibility bulk-edit`, respectively.
- Under `cf pay-per-use`, replace `operator get-configuration`,
  `operator update-configuration`, and `operator set-configuration` with
  `buyer configuration get`, `buyer configuration edit`, and
  `buyer configuration replace`, respectively.
- Under `cf pay-per-use`, replace `agreements create` and `agreements list`
  with `deals create` and `deals list`, respectively.
