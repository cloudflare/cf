---
"cf": patch
---

Rank `cf queues messages push` first when searching to send a message to a queue

`cf cli search` ranked `cf queues messages ack` first for queries such as "send a message to a queue" or "publish a message to a queue", because the word "a" matched every word starting with "a" by prefix. One-letter query words now match whole words only, and `cf queues messages push` also matches "send" and "publish".
