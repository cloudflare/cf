---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`36553383f72756b785285e07aec55e1a9aa952e9`.

Breaking change: two Workers Builds commands were renamed without compatibility
aliases. Update scripts to use the new commands:

- `cf builds deploy-hooks update` → `cf builds deploy-hooks replace`
- `cf builds previews update` → `cf builds previews edit`
