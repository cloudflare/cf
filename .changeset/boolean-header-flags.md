---
"cf": patch
---

Make boolean header parameters boolean flags

Header parameters that the API schema declares as boolean, such as `--x-magic-new-hc-target` on `cf magic-transit` tunnel, interconnect and site commands, were generated as string flags. Passing the flag without a value sent an empty header. These flags are now boolean, so `--x-magic-new-hc-target` sends `true` and `--no-x-magic-new-hc-target` sends `false`; an explicit `true` or `false` value still works.
