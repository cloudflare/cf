---
"cf": minor
---

Compare requestable OAuth scopes with the current login

Use `cf auth scopes --available --filter workers` to see which scopes cf can request and which ones your current login grants. The command shows a table in a terminal and JSON in pipes, CI, and agents. Use `--json` or `--no-json` to override the format. When cf cannot determine your OAuth grants, it omits the status column and reports `granted: null` in JSON.
