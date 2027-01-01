# FYNX Money and FYNX Legacy

Landing pages, waitlist and private owner workspaces for both products. Plain HTML, CSS and JavaScript on GitHub Pages, with no build step.

| File | What it is |
| --- | --- |
| `index.html`, `how-it-works.html`, `faq.html`, legal pages | Public site |
| `index.html`, `legacy/index.html`, `assets/home.css`, `assets/home.js` | The two first pages, in the same style as FYNX Data, API and Enterprise. Inner pages still use `assets/site.css` |
| `waitlist.html`, `public-waitlist.js` | Sign-up form. Posts to the `webWaitlist` function, whose allowed origins are in `FYNX-web/backend/business-public.cjs` |
| `admin-login.html` | Owner sign-in |
| `product-preview.html`, `assets/app.js` | Private workspace. Records stay in the browser that made them |
| `dashboard.html` | People on the waitlist |
| `assets/owner.js` | Access check. The Firestore rules decide who is an owner |
| `legacy/` | FYNX Legacy: public pages, workspace (`app.html`) and shared rules (`model.js`) |
| `backend/legacy/` | Account service for Legacy. Not deployed and off by default |
| `docs/legacy/` | Start with the README there |

This repository is public, so never put real balances, customer details or secret keys in it.

After changing a page title or description, run `python3 scripts/build-search.py`.
