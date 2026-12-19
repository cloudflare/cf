---
"cf": patch
---

Suggest `cf auth create <profile>` when a named profile's OAuth token can't be refreshed

The error previously told every user to run `cf auth login`, which only re-authenticates the `default` profile. With a named profile active, it now names the command that re-authenticates that profile.
