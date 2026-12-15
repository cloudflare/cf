---
"cf": patch
---

Reject Node.js releases older than 22.19.0 at startup

cf now exits with an error that names the required version, v22.19.0, when it
runs on an older Node.js release. Previously it only checked for Node.js 22, so
releases from 22.0.0 to 22.18.x started without any message even though cf's
dependencies require 22.19.0, and the error for older majors asked for
"Node.js v22 or newer".
