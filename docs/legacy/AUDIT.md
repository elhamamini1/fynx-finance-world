# Audit, 24 December 2026

Read from source in `fynx-finance-world` and `FYNX-web`. Live services were not tested.

## What exists

| Area | Found | Used by Legacy |
| --- | --- | --- |
| Site | `fynx-finance-world`: plain HTML and JavaScript on GitHub Pages, no build step | Same approach, in `/legacy` |
| Sign-in | Firebase Authentication, project `fynx-c7a28`, shared by FYNX sites | Same sign-in. `assets/owner.js` now serves both products |
| Database | Firestore. Rules are in `FYNX-web/backend/rules/firestore.rules` | Same database, separate server-only area |
| Saving to an account | `fynxAccountSync` in FYNX-web: revisions, conflict checks, retry safety, deletion | Same design. A separate function, because the brief asks for Legacy records to be isolated |
| Billing | Live Stripe memberships checked on the server (`consumerLiveWorkspace`) | Not touched. Legacy plans are settings only |
| Waitlist | `webWaitlist` function | Same list. It cannot yet tell Legacy sign-ups apart |
| Broker connections | `FYNX-web/backend/accounts`: designed, every provider off | Not used |

## Two products already use the name FYNX Money

1. **This repository**: the trader workspace. Before the redesign its dashboard showed fixed example numbers. It now stores accounts, funded accounts and gains in one browser.
2. **`FYNX-web/personal-finance`** ("My Money"): budgets, net worth, debts, insurance, retirement, and an estate planner with documents and beneficiaries. It can save to a FYNX account.

Legacy can read both: the first directly, the second from its backup file. **Decision needed:** which one is FYNX Money. Until then, budgeting and net worth were not rebuilt here, because My Money already has them.

## Problems found

1. **Admins can read everything.** The Firestore rules let two admin accounts read and write every document from a browser. That would include Legacy plans. See the launch blockers.
2. **Sign-ups may be failing.** `webWaitlist` in source does not list `https://elhamamini1.github.io` as allowed.
3. **Money amounts had no history or account storage** in this repository's workspace, so clearing the browser loses them. Backup exists.
4. **Open pull requests 2, 3 and 4** change the same pages as the redesign and may no longer be needed.
