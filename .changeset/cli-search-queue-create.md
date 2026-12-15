---
"cf": patch
---

Ignore articles and prepositions in `cf cli search` queries

Words such as "a", "the" and "for" were matched like any other query word, so they favoured commands whose summary happened to contain them: `cf cli search "create a queue"` ranked `cf queues consumers create` ("Create a Queue Consumer") above `cf queues create`. Search now leaves these words out of the query.
