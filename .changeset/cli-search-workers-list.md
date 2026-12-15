---
"cf": patch
---

Rank `cf workers list` first when searching for Workers in an account

`cf cli search "list Workers in my account"` returned `cf workers-vpc services list` first, because that command's description also mentions Workers and the account. `cf workers list` now carries an "account" search keyword, so it leads for these queries while searches that name Workers VPC still find the VPC command.
