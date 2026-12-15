---
"cf": patch
---

Support Yarn Plug'n'Play projects

`cf build`, `cf dev` and `cf deploy` looked for Wrangler only in `node_modules` directories, so a Yarn PnP project, which has none, failed with "wrangler is declared … but is not installed" even though Wrangler was installed. cf now resolves the declared Wrangler through Node's own resolution when the project uses PnP, which the PnP runtime points at its cache, runs a delegate that lives inside a Yarn cache zip through Node, and asks Yarn to unplug cf so Node can load it from a real directory rather than a zip, where some Node versions fail with `EBADF`. Projects with `node_modules` resolve as before, and installations in a parent directory outside the workspace are still ignored.
