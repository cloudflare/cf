---
"cf": patch
---

Mark repeatable flags as arrays in command metadata

`cf` command metadata now marks every flag that takes repeated values with `array: true`, matching what the command accepts. Previously, array query and body flags were listed as plain strings.

Query parameters that accept either one value or a list, such as `cf cloudforce-one rules list --namespace`, are now repeatable array flags in both the command and its metadata, instead of single strings.
