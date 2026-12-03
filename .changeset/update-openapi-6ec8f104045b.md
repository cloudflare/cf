---
"cf": minor
---

Update the generated command surface for Cloudflare API schemas revision
`6ec8f104045b1c32c5f2e58975fb32f274d403a6`.

**Breaking changes:** Update scripts that use these `cf cloudforce-one` commands:

- Replace `update` with `edit` under `priority-intelligence interests`, `threat-intel datasets`, `threat-intel events` (including `categories`, `legacy raw`, and `queries`), `threat-intel indicators` (including `relationships`), `threat-intel tags` (including `categories` and `relationships`), and `threat-signals feeds` and `skills`.
- Replace `priority-intelligence matches update` with `priority-intelligence matches triage`.
- Replace `threat-signals articles mark-read` and `bulk-mark-read` with `edit` and `bulk-edit`, respectively.
- Replace `threat-intel events bulk-update` with `threat-intel events bulk-edit`.
- Replace `threat-intel events delete <dataset-id>` with `threat-intel events bulk-delete --dataset-id <dataset-id>`.
- Pass numeric values to `--page` and `--per-page` on `requests messages list`.

`cf brand-protection urls get` and `cf brand-protection urls submit` have been removed, with no direct CLI replacements.
