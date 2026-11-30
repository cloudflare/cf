---
"cf": minor
---

Add `cf durable-objects export`

Download a SQLite-backed Durable Object's database as a single SQLite file
without waking the object. Name the object as your code does, by Worker, class
and name, or pass `--id` for objects created with `newUniqueId()`.
