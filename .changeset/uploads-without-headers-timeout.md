---
"cf": patch
---

Let uploads that take longer than five minutes to send finish

Uploads such as `cf r2 objects put` no longer fail with `Request failed: fetch failed` after five minutes while their body is still being sent. They now fail only after five minutes without progress: while sending, or while waiting for the response once the body is sent.
