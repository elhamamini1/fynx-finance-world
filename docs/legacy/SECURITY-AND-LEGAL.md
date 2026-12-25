# Security and legal launch blockers

This is an engineer's list, not legal advice or a security audit. No audit or certification exists.

## Must be done before anyone else's real plan is stored

1. **Stop browser admin access to Legacy records.** The catch-all rule in `FYNX-web/backend/rules/firestore.rules` must exclude every `fynxLegacy*` collection. Rules only add access, so a separate deny rule will not work. Test it with the Firestore emulator.
2. **Passkeys or another phishing-resistant sign-in**, multi-factor sign-in, and a recovery process that cannot skip them. Design against NIST SP 800-63B-4.
3. **Encryption key review.** Google encrypts Firestore storage by default. Decide whether plans also need encryption with managed keys that staff cannot use alone.
4. **Independent penetration test, with fixes checked again.** Cover OWASP ASVS access control, session and data protection requirements.
5. **Backups, restore practice, incident plan, monitoring, and dependency checks.**
6. **Privacy policy and terms** updated for Legacy. The current ones cover Money and the waitlist only.
7. **Load the site from its own domain** and add a content security policy.

## Must be decided by qualified lawyers

- Which states and countries come first
- Whether any Legacy feature is the practice of law, a fiduciary service or a regulated financial service there
- How digital asset access laws apply. In the US, start with each state's version of the Revised Uniform Fiduciary Access to Digital Assets Act
- Consent, retention and deletion, including after a death
- Death reports, incapacity, reviewers and evidence: the whole workflow, before any of it is built for real
- Marketing words such as "protect" and "estate"

## Threats

| Threat | Now | Still needed |
| --- | --- | --- |
| Someone takes over the owner's account | Recent sign-in for sharing, export, invites and deletion | Passkeys, alerts, device list |
| A relative looks for more than they were given | Nothing shared by default. One function builds every family view and search | Penetration test |
| Someone fakes a death | No reporting exists. A missed check-in releases nothing | Legal design, identity checks, independent reviewers |
| Forged papers | Same | Specialist review process |
| FYNX staff or a stolen admin account | Changed history is detectable, unless the whole chain is rewritten | Blocker 1, outside log storage, two-person access |
| A secret typed by mistake | Refused in the app and on the server | It cannot catch every format. Keep warning people |
| Someone else uses the same browser | Amounts can be hidden. Sign-in protects the page, not the stored data | Account storage, then removal of the local copy |
| FYNX shuts down | The family guide is a file that works alone. Plans can be exported | Shutdown promise in the terms |

## Switches

`FynxLegacy.FLAGS` in `legacy/model.js` are all false and frozen. The server has its own switches (`FYNX_LEGACY_MODE`, `FYNX_LEGACY_TESTERS`, `FYNX_LEGACY_INVITES`), which are off when unset. Changing a switch in the browser gives no one access.
