---
"cf": minor
---

Report program status to the terminal with OSC 7501

cf now tells supporting terminals, such as Rex, whether it is working, waiting on a prompt or login, or has finished or failed `cf build`, `cf deploy`, `cf previews deploy` or `cf workers versions create`. Terminals show this outside the terminal buffer without scraping output, and terminals that do not support the sequence ignore it.

Reports are written to stderr only when it is a terminal outside CI. `CF_NO_OSC_PROGRESS=1`, `CF_QUIET=1` and `--quiet` disable them along with the existing OSC 9;4 progress.
