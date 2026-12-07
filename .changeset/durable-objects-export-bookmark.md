---
"cf": minor
---

Export a Durable Object's database at a bookmark or timestamp

Use `--bookmark` or `--timestamp` with `cf durable-objects export` to download an earlier version of the database. Pass a timestamp in Unix seconds or RFC 3339 format. The output includes the bookmark of the exported state, or `null` if the archive has no bookmark.

```sh
cf durable-objects export --worker my-worker --class ChatRoom --name lobby --timestamp 2026-12-07T08:00:00Z
```
