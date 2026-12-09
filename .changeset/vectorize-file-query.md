---
"cf": patch
---

Preserve query options on file and multipart uploads

Vectorize insert and upsert honor `--unparsable-behavior` when reading NDJSON
from `--file`. Workers KV preserves key expiration options when uploading a
file or sending a multipart value with metadata.
