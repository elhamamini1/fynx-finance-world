# Data design

One rules file, `legacy/model.js`, is loaded by the app, the public pages and the server. A share that does not reach 100%, or text that looks like a recovery phrase, is refused in all three.

## Records

| Record | Holds | Notes |
| --- | --- | --- |
| Settings | currency, hidden amounts, crypto and business answers | |
| Asset | name, type, provider, last 4, value or unknown, currency, ownership, my share, where the value came from, dates, first step | An unknown value is `null`, never 0. Trading firm money, insurance and debts are kept out of assets |
| Shared link | source, record key, state, date, last name seen | One link for each source record, which is what stops doubles |
| Source | what was shared, when it was allowed, when it ended | The consent record |
| Recipient, shares | first choice and backup, by asset or for everything else | Wishes only. The provider's own record is a separate field |
| Contact | role, contact details, sharing choices, end date | Sharing starts at nothing. Ending access clears it |
| Document | name, type, status, place, expiry, tags, versions | No files |
| Check-in, emergency, incapacity, business, message, rehearsal, guide, log | | Messages are never part of what family can see |

## Server

`backend/legacy/service.cjs`, one callable function `fynxLegacy`, same Firebase project.

```
fynxLegacyUsers/{uid}/sections/{core|assets|people|docs|businesses|messages|log}
fynxLegacyUsers/{uid}/receipts/{changeId}    a repeated request applies once
fynxLegacyUsers/{uid}/audit/{n}              each entry holds the hash of the one before
fynxLegacyLinks/{id}                         a family member's link, only the hash of the code
fynxLegacyRate/{hash}
```

| Action | Who | Checks |
| --- | --- | --- |
| `read`, `save`, `audit` | Owner | Identity from the token. Section revisions stop silent overwrites. Widening access needs a recent sign-in |
| `export`, `invite`, `delete` | Owner | Sign-in within 10 minutes |
| `accept` | Invited person | Code, matching confirmed email, 7 days |
| `family` | Accepted person | Re-reads the plan and returns only `familyView`. Search uses the same result |
| `upload`, `report`, `release`, `send` | No one | Always refused |

Not built: reviewer accounts, case records, notifications, background jobs, membership checks. Case review exists only as practice in the browser.
