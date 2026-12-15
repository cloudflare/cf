---
"cf": patch
---

Ignore "a", "an", "the" and "for" in `cf cli search` queries

These words were matched like any other query word, so they favoured commands whose summary happened to contain them: `cf cli search "create a queue"` ranked `cf queues consumers create` ("Create a Queue Consumer") above `cf queues create`. Search now leaves them out when they appear as whole words in the query.
