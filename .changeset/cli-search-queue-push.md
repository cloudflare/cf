---
"cf": patch
---

Rank `cf queues messages push` first when searching to send a message to a queue

`cf cli search` ranked `cf queues messages ack` or other commands first for queries such as "send a message to a queue" or "publish a message to a queue". `cf queues messages push` now also matches "send", "publish" and "queue", and `cf queues messages bulk-push` matches "send", "publish" and "batch".
