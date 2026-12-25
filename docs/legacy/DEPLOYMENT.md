# Switching on account storage

Do not do this until the blockers in SECURITY-AND-LEGAL.md are closed and the owner approves.

1. Change and test the Firestore rules so no browser, including an admin, can read `fynxLegacy*`.
2. Package `backend/legacy/*.cjs` with `legacy/model.js` and `legacy/phrase-words.js`, keeping the folder layout, as its own Firebase codebase. Never deploy it over another codebase.
3. Deploy only `functions:fynxLegacy` with every switch unset. Confirm it refuses a signed-in user.
4. Set `FYNX_LEGACY_MODE=private-beta` and `FYNX_LEGACY_TESTERS` to test account IDs only.
5. Connect `legacy/account.js` to the workspace, with a clear choice to move the plan from the browser.
6. Repeat every server test with two real test accounts.

To turn it off, unset `FYNX_LEGACY_MODE`. Nothing is deleted.
