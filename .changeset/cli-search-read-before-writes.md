---
"cf": patch
---

Rank the read command first when `cf cli search` asks to read or look up a resource

Searches such as "read Zero Trust organization" and "look up the Zero Trust organization" listed `cf zero-trust organization update` and other writes ahead of `cf zero-trust organization get`, which the lookup phrasing left out entirely. A query word shorter than five letters that a command's path, summary or keywords already use is no longer fuzzy-matched, since a single edit turns it into another common word ("look" into "lock", "get" into "set") and the many options of write commands collected those matches. Other short typos, such as "zons" or "lit", are still corrected. `cf zero-trust organization get` also gains "read" and "look" as search keywords.
