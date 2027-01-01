---
"cf": minor
---

Add experimental `cf dev --usage`

Count what your Workers do while running locally, per Worker and product:
requests, service binding calls, Durable Object requests and WebSocket
messages, KV, R2, Queue and Durable Object storage calls, KV keys read, D1 and
Durable Object SQLite rows read and written, and Queue messages delivered,
with the hourly rate at the current pace. Dev servers report usage by
appending to the directory in `CLOUDFLARE_USAGE_PATH`; dev servers that do not
report usage yet show none.

Pass `--usage-report <path>` to also write the usage as JSON when the dev server stops.
