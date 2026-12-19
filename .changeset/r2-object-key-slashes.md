---
"cf": patch
---

Stop percent-encoding slashes in R2 object keys

`cf r2 objects put`, `get`, and `delete` encoded the whole `<object-key>` as
one path segment, turning `photos/test-key.jpg` into `photos%2Ftest-key.jpg`
even though their help text says slashes must be sent literally. A path
parameter whose schema sets `allowReserved` is now encoded segment by
segment, so slashes stay literal while other reserved characters are still
percent-encoded, in the request, the `--dry-run` URL, and the typed
operation.
