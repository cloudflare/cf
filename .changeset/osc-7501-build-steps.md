---
"cf": patch
---

Report build and deploy steps through OSC 7501

`cf build`, `cf deploy`, `cf previews deploy` and `cf workers versions create` now report the step they are on, such as detecting the project, preparing static assets, reading the build output, or resolving the account, so supporting terminals show more than a single working state during long workflows.
