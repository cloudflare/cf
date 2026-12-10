---
"cf": minor
---

Suggest full commands when a command is not found

An unknown command now lists up to two close commands with the arguments and flags you typed, such as `cf zones list --name example.com` for `cf zone list --name example.com`. The suggestions cover typos, singular and plural words, swapped word order, and a group left out in front, as in `cf observability tail` for `cf tail`. Each suggestion accepts the flags and arguments you typed.

When no command is close, or the suggestion is wrong, the error points to `cf cli search` with your words in place of the help line.
