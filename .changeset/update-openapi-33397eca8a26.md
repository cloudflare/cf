---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`33397eca8a26d5546f12f0f79dd24673e8cf2b47`.

Breaking change: `cf intel attack-surface-report issue-types get` is now
`cf intel attack-surface-report issue-types list`. The old name is not an
alias, so update scripts to use `list`.
