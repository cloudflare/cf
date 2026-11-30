---
"cf": patch
---

Show multipart form fields under their API names in dry runs

`--dry-run` previews of multipart commands now list value flags under the form
field names the request sends, such as `requireSignedURLs` for
`cf images create --require-signed-urls`, instead of the flag names.
