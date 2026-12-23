---
"cf": minor
---

Compare requestable OAuth scopes with the current login

Use `cf auth scopes --available --filter workers` to see exact scope IDs, including those your login did not grant. In JSON output, `granted` is `null` when cf cannot determine the current OAuth grants, such as when an API token is active.
