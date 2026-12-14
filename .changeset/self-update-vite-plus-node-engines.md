---
"cf": patch
---

Stop `cf self-update` from silently downgrading a global Vite+ installation

`cf self-update` now resolves the target release before running Vite+ and installs that exact version, instead of letting `vp` fall back to an older release that supports the running Node.js. If the release does not support the running Node.js, `cf self-update` and `cf self-update --dry-run` report the required version and leave the installation unchanged.
