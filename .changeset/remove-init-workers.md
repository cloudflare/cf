---
"cf": minor
---

Remove the `cf init workers` subcommand

This is a breaking change: `cf init workers` now initializes a directory named `workers` instead of running a separate Workers initializer. The subcommand did the same thing as `cf init`, but it took the name `workers` away from the `[directory]` positional, and each new product subcommand would have taken another. Use `cf init [directory]` instead.
