---
"cf": minor
---

Push and run Container images in the registry of their jurisdiction

Images of experimental Durable Object-managed Containers (`schedulingPolicy: "durable-object"`) can now set `jurisdictions` to one or more of `"eu"`, `"fedramp"`, `"retail"`, and `"us"`. `cf deploy` and `cf workers versions create` push them to, and prepare them in, each jurisdiction's managed registry. An image in several registries runs from a reference without a registry host, which each Container pulls from the registry of its own jurisdiction.

Images built from a Dockerfile for other Containers are now pushed to the managed registry for the Container's `constraints.jurisdiction`, also by `cf previews deploy`.
