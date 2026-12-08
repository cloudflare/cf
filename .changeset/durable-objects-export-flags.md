---
"cf": minor
---

Use named flags to select a Durable Object for export

This is a breaking change during the 1.0 prerelease: replace positional Worker,
class, and object names with `--worker`, `--class`, and `--name`. You can still
use `--namespace-id` instead of `--worker` and `--class`, or `--id` instead of
`--name`.

```sh
cf durable-objects export --worker chat --class Room --name lobby
```
