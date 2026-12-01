---
"cf": patch
---

Scaffold missing TypeScript project files during setup

When setup generates `cloudflare.config.ts` for an existing project, it also creates a missing `package.json` or `tsconfig.json` and installs the required tooling. Existing scripts and compiler settings are preserved.
