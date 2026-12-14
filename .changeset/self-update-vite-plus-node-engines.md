---
"cf": patch
---

Stop `cf self-update` from silently downgrading a global Vite+ installation

For a global Vite+ installation, `cf self-update` now looks up the release it is about to install and installs that release tag with the Node.js version Vite+ uses, instead of letting `vp update --latest` fall back to an older release. If the release does not support that Node.js version, is older than the installed cf, or cannot be looked up, `cf self-update` and `cf self-update --dry-run` explain why and leave the installation unchanged.
