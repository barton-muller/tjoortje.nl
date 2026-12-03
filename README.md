# tjoortje.nl

Wedding website of Tjeerd & Noortje. Static site (Vite + TypeScript) on GitHub Pages. Current features: pixel-art pond, congratulations messages stored in a GitHub gist.

## Develop

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm test           # Playwright smoke tests against the production build
```

Without a backend configured the site runs in **test mode**: messages are kept in the browser's `localStorage`, so the form works but nobody else sees them. A note on the page says so.

Playwright needs browsers (`npx playwright install chromium`). If a Chromium is already installed: `CHROMIUM_PATH=/path/to/chromium npm test`.

## Backend (one-time setup)

Messages live in a private GitHub gist, written from the browser with a token that has only the `gist` scope. Same approach as the pixies repo.

```sh
python3 tools/setup_gist.py --from-pixies ../pixies/config.js   # reuse the pixies token, create a new gist
python3 tools/setup_gist.py                                     # or paste a token when prompted
```

This writes `src/config.json` (gist id + obfuscated token). Commit it. The token is readable by anyone who opens the site's JavaScript; read the trade-offs in [docs/backend.md](docs/backend.md) before choosing which token to use.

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
index.html            page (pond + congratulations)
src/pond.ts           pixel-art canvas
src/pixel.ts          pixel scale and colour helpers (shared by pond and future games)
src/store.ts          data layer: list/add records in a collection
src/guestbook.ts      congratulations feature
src/config.json       gist id + token (written by tools/setup_gist.py)
src/style.css         styles
tools/setup_gist.py   backend setup
tests/                Playwright
docs/                 backend.md, pixel-art.md
CLAUDE.md             instructions for Claude Code sessions
```

## Working with Claude

`CLAUDE.md` holds the conventions Claude follows in this repo (pixel-art rules, security rules for store data, language split). Read it too before big changes: it is the shortest description of how the pieces fit.
