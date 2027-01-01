---
"cf": patch
---

Ignore filler words such as "a" and "to" in `cf cli search` queries

`cf cli search` matched every query word by prefix, so "a" matched every indexed word starting with "a", and commands such as `cf queues messages ack` outranked the command the rest of the query described. Common filler words are now left out of the search, except where the query spells out a hyphenated command name that contains them, such as "to markdown" for `cf ai to-markdown`.
