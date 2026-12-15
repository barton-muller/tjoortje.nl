# tjoortje.nl

Wedding website of Tjeerd & Noortje. Static site (Vite + TypeScript) on GitHub Pages: pixel-art dusk scene, home page with two musicians (click either for the duet), a maze game on the yearbook page, an encrypted guest forum, yearbook, gifts, dietary form link, contact form for the master of ceremonies, song requests and congratulations. Data lives in a GitHub repo (see Backend). Pages are described in [docs/pages.md](docs/pages.md).

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # Playwright smoke tests against the production build
```

In `npm run dev`, and without a backend configured, the site runs in **test mode** (`VITE_REPO_STORE=1 npm run dev` uses the real repo): messages are kept in the browser's `localStorage`, so the form works but nobody else sees them. A note on the page says so.

Playwright needs browsers (`npx playwright install chromium`). If a Chromium is already installed: `CHROMIUM_PATH=/path/to/chromium npm test`.

## Backend (one-time setup)

Messages are one JSON file (`wishes.json`) in the git repo [`tjoortje-storage`](https://github.com/barton-muller/tjoortje-storage), one commit per message, read and written from the browser through a small Worker, [git-as-backend-central](https://github.com/barton-muller/git-as-backend-central), which holds a fine-grained token limited to that repo so the browser never does.

1. Create a fine-grained token: only `tjoortje-storage`, **Contents: Read and write**, expiry after the wedding.
2. `python3 tools/setup_gacb.py`, paste the token. Commit the resulting `src/config.json`.

The browser only ever sees a revocable share id + secret, readable by anyone who opens the site's JavaScript but limited to that repo through the Worker's permission check — unlike a leaked token, it can be revoked without rotating any GitHub credential. Details and trade-offs: [docs/backend.md](docs/backend.md).

## Still to fill in

| What | Where | Until then |
| --- | --- | --- |
| Forum password | `python3 tools/set_forum_password.py` (writes only a hash into `src/config.json`), then give the secret to the guests, not the couple | forum page says "binnenkort open" |
| Google Form link (diet) | `DIET_FORM_URL` in `src/site.ts` | button disabled, "formulier volgt" |
| Master of ceremonies e-mail | `CEREMONY_MASTER_EMAIL` in `src/site.ts` | form disabled |
| Real copy for gifts and yearbook | `cadeaus.html`, `smoelenboekje.html` (lorem ipsum now) | |

## Deploy

1. Push to `main`. `.github/workflows/deploy.yml` builds and publishes.
2. Repo **Settings → Pages → Source: GitHub Actions** (first time only). The site is then live at `https://barton-muller.github.io/tjoortje.nl/`.
3. Custom domain: Settings → Pages → Custom domain `tjoortje.nl`, then at the registrar:
   - apex `tjoortje.nl`: `A` records to `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - `www`: `CNAME` to `barton-muller.github.io`
   - once DNS has propagated, tick **Enforce HTTPS**.

The build uses relative URLs, so it works on both addresses. Pages must therefore live in the repo root.

## Layout

```
*.html                pages (index, plannen, smoelenboekje, cadeaus, dieetwensen, contact, verzoeknummers, felicitaties)
src/sky.ts, dusk.ts   dusk sky backdrop behind every sub page (dusk.ts shared with the home scene)
src/scene.ts          home page scene (Utrecht, hill, canal, car)
src/stage.ts          the two musicians and the duet
src/maze.ts, route.ts route game on the yearbook page
src/home.ts, musicians.ts, audio.ts, tunes.ts   home page, sprites, synth, the duet
src/feed.ts           store collection as a list (guestbook, forum, requests)
src/crypto.ts         forum encryption
src/site.ts           page list and settings to fill in
src/pixel.ts          pixel scale and colour helpers (shared by sky, scene and games)
src/store.ts          picks the backend (git repo via gacb, or localStorage)
src/repo-store.ts     data layer over pages-storage: list/add records in a collection
src/gacb-store.ts     pages-storage Store that proxies through git-as-backend-central
src/guestbook.ts      congratulations feature
src/config.json       gacb share id + secret (written by tools/setup_gacb.py)
src/style.css         styles
tools/setup_gacb.py   backend share setup
tools/set_forum_password.py  forum password check
tests/                Playwright
docs/                 backend.md, pixel-art.md
CLAUDE.md             instructions for Claude Code sessions
```

## Working with Claude

`CLAUDE.md` holds the conventions Claude follows in this repo (pixel-art rules, security rules for store data, language split). Read it too before big changes: it is the shortest description of how the pieces fit.
