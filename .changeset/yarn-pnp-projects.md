---
"cf": patch
---

Support Yarn Plug'n'Play projects

`cf build`, `cf dev` and `cf deploy` looked for Wrangler only in `node_modules` directories, so a Yarn Plug'n'Play project, which has none, failed with "wrangler is declared … but is not installed" even though Wrangler was installed. When cf runs through Yarn, as in `yarn cf deploy`, it now resolves the declared Wrangler through Node's own resolution, which Yarn's runtime points at its cache, and runs the delegate through Node, because a cache zip entry cannot be executed; cf also asks Yarn to unplug cf itself, so Node loads cf from a real directory rather than a zip, which some Node versions cannot read. Projects with `node_modules` resolve as before, installations in a parent directory outside the workspace are still ignored, and a Plug'n'Play project run without Yarn now says to install cf in the project and run it through Yarn, rather than suggesting that Wrangler be installed.
