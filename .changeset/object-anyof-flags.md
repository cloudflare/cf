---
"cf": patch
---

Generate flags for compatible `anyOf` request bodies

Use field flags for supported object alternatives instead of writing a full JSON body. If the flags do not produce an allowed shape, `cf` groups errors by alternative so you can fix one shape at a time. For more than three alternatives, it shows the three with the fewest errors and says how many it omitted. `--body` remains available for requests that flags cannot express.
