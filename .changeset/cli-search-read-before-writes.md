---
"cf": patch
---

Rank the read command first when `cf cli search` asks to read or look up a resource

Searches such as "read Zero Trust organization" and "look up the Zero Trust organization" listed `cf zero-trust organization update` and other writes ahead of `cf zero-trust organization get`, which the lookup phrasing left out entirely. Fuzzy matching no longer applies to query words shorter than five letters, where a single edit turns one common word into another ("look" into "lock", "get" into "set") and the many options of write commands collected those matches. `cf zero-trust organization get` also gains "read" and "look" as search keywords.
