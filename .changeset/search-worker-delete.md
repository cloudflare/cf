---
"cf": patch
---

Rank `cf workers delete` first when searching for deleting a Worker

`cf cli search` ranked `cf workers secrets delete` first for "delete a Worker script" and a Zero Trust DLP validator deletion first for "delete a Worker". Searches for deleting a Worker now lead with `cf workers delete`, while "delete worker secret" still leads with `cf workers secrets delete` and "delete a Worker version" with `cf workers versions delete`. Search also ignores filler words such as "a" and "the", which matched unrelated words by prefix, unless the query has no other words.
