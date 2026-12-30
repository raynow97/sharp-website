# Sharp

A reading app for students: one word at a time, with flashcards and a daily streak. Live at [www.getsharpapp.com](https://www.getsharpapp.com).

The site is static. There is no build step: the browser loads the files in this repo as they are. A merge to `main` goes live through Vercel.

## Where things are

| Folder | What it holds |
| --- | --- |
| `index.html`, `home/` | The homepage and its free reader |
| `app/` | The app at `/app/`. Keys, price and free limits are in `app/config.js` |
| `app/js/` | App logic, one file for each subject |
| `app/js/views/` | One file for each screen |
| `shared/` | Code that the homepage and the app both use: word timing, PDF and EPUB reading |
| `library/` | The chapter notes (JSON) and their index |
| `supabase/` | Database schema, migrations and server functions |
| `api/`, `vercel.json` | A small read a few times a day that keeps the free Supabase project awake |
| `mobile/` | The iPhone and Android wrapper (Capacitor) |
| `vendor/` | Copies of Supabase and pdf.js, so the site does not depend on a CDN |
| `sw.js` | Offline reading |
| `privacy/`, `terms/` | Legal pages |
| `tests/` | Automatic tests |

## Where to make a change

| To change | Open |
| --- | --- |
| Price, free limits, homepage limit | `app/config.js` |
| Which screen an address opens | `app/js/main.js` |
| What is saved on the device | `app/js/state.js` |
| Sync with the server | `app/js/sync.js` |
| How words play | `app/js/player.js`, `shared/pacing.js` |
| How facts become flashcards | `app/js/facts.js` |
| Institute codes | `app/js/licence.js`, `supabase/migrations/20261222_licences.sql` |
| Blocked email services | `supabase/blocked-domains.txt`, then [docs/SETUP.md](docs/SETUP.md) part 7 |
| Colours and spacing | the top of `app/app.css` |

## Run and test

From the repo root, run `npx serve .` and open `/app/`. To test:

```
cd tests
npm install
npx playwright install chromium
npm test
npm run lint
```

Setup of accounts, payments and institute codes: [docs/SETUP.md](docs/SETUP.md). Store text: [mobile/STORE.md](mobile/STORE.md).
