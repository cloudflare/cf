---
"cf": patch
---

Align the startup Node.js version check with the supported `engines.node` range

`cf` now hard-fails only on an unparseable Node.js version or one below
22, and warns without exiting when the running version works but falls
outside the supported ranges — for example 22.18.0 or 24.14.1.
