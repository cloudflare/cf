---
"cf": minor
---

Support client-rendered Angular CLI applications in `cf dev` and `cf build`

Run `cf dev` in a new Angular CLI application to start `ng serve` without
changing `angular.json`. `cf build` runs `ng build` and packages the browser
assets with single-page application routing. Use Wrangler for server-rendered
Angular applications.
