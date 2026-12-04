---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`449452845eabe32177d267a91d6951a3ec8ccd4e`.

**Breaking:** Seven `cf r2 buckets` commands have been renamed without aliases.
Update scripts to use the new names:

- `cf r2 buckets cors update` → `cf r2 buckets cors replace`
- `cf r2 buckets domains custom update` → `cf r2 buckets domains custom edit`
- `cf r2 buckets domains managed update` → `cf r2 buckets domains managed replace`
- `cf r2 buckets event-notifications update` → `cf r2 buckets event-notifications create`
- `cf r2 buckets lifecycle update` → `cf r2 buckets lifecycle replace`
- `cf r2 buckets local-uploads update` → `cf r2 buckets local-uploads replace`
- `cf r2 buckets locks update` → `cf r2 buckets locks replace`
