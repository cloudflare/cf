---
"cf": minor
---

Rename `cf update` to `cf self-update` and add `cf self-upgrade` as an alias

The primary command for updating the running `cf` installation is now `cf self-update`. `cf self-upgrade` and `cf update` remain available as hidden aliases (`cf update` prints a short notice pointing to `cf self-update` unless `--quiet` is passed).
