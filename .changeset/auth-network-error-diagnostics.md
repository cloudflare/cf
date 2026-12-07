---
"cf": patch
---

Surface auth-server and API reachability failures accurately in `cf auth login`, `cf auth whoami`, and OAuth token refresh

- Recognize `@cloudflare/workers-auth`'s `ErrorAuthServerUnreachable` (directly or wrapped on `cause`) across package boundaries so TLS, DNS, and connectivity failures during OAuth refresh and device login render with their underlying cause and actionable hints.
- Avoid reporting `"Not authenticated"` in `cf auth whoami` or `"Existing tokens are invalid or expired"` in `cf auth login` when the auth server cannot be reached.
- Warn with the sanitized underlying network error and hint in `cf auth whoami` when API verification probes cannot reach `api.cloudflare.com`.
