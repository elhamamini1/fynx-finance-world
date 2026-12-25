# FYNX Legacy

The second FYNX product. FYNX Money manages what someone owns. FYNX Legacy helps their family know what to do.

- [Audit of what already existed](AUDIT.md)
- [Data design and server rules](ARCHITECTURE.md)
- [Security and legal launch blockers](SECURITY-AND-LEGAL.md)
- [Roadmap and customer research](ROADMAP.md)
- [How to switch on account storage later](DEPLOYMENT.md)

## What works, what is practice, what is planned

| Part | State |
| --- | --- |
| Wealth map, shares, contacts and sharing choices, document list, check-in dates, incapacity record, business plan, message drafts, score, suggestions | Works. Saved in one browser |
| Family guide (preview, file, text), family rehearsal, backup and restore | Works |
| Bringing in records from FYNX Money, with consent, no doubles, change detection and a stop button | Works in the same browser, or from a My Money backup file |
| Ten public pages with tools | Works. Nothing entered is saved or sent |
| Family portal preview, check-in stages, report review | Practice only, with no real effect |
| Account storage, invitations, family access, history | Server code and client written and tested against an in-memory database. Not connected to the screens, not deployed, off by default |
| Uploads, email reminders, message delivery, audio and video, bank connections, professional accounts, billing, outside AI | Planned. No working code pretends otherwise |
| Death reports and document release | Off. The server refuses them by name |

## Tests

```sh
node --test tests/*.test.cjs backend/legacy/test/*.test.cjs
python3 tests/money_browser.py
AXE=path/to/axe.min.js python3 tests/legacy_browser.py
```

Results on 24 December 2026: 43 of 43 rules and server tests passed. 311 of 311 browser checks passed in Chrome at 1280, 768, 390 and 340 pixels wide, including automated accessibility checks on every page and screen. FYNX Money browser tests finished with no errors. Owner sign-in was replaced by a stand-in.

Not tested: a real owner sign-in, real Firestore, Safari and Firefox, a real phone, a screen reader used by a person, or anyone outside FYNX.
