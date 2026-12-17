---
"cf": patch
---

Keep a nested entry module's path when deploying or uploading a version

`cf deploy` and `cf workers versions create` uploaded a Build Output entry module at `server/index.js` as `index.js`, so its relative imports resolved from the wrong directory. The entry module now keeps its path from the Build Output manifest.
