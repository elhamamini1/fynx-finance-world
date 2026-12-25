# FYNX Money

Landing page, waitlist and private owner workspace for FYNX Money. Plain HTML, CSS and JavaScript on GitHub Pages, with no build step.

| File | What it is |
| --- | --- |
| `index.html`, `how-it-works.html`, `faq.html`, legal pages | Public site |
| `waitlist.html`, `public-waitlist.js` | Sign-up form. Posts to the `webWaitlist` function, whose allowed origins are in `FYNX-web/backend/business-public.cjs` |
| `admin-login.html` | Owner sign-in |
| `product-preview.html`, `assets/app.js` | Private workspace. Records stay in the browser that made them |
| `dashboard.html` | People on the waitlist |
| `assets/owner.js` | Access check. The Firestore rules decide who is an owner |

This repository is public, so never put real balances, customer details or secret keys in it.

After changing a page title or description, run `python3 scripts/build-search.py`.
