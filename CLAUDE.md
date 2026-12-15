# tjoortje.nl

Wedding website of Tjeerd & Noortje. Static site on GitHub Pages at tjoortje.nl, built to become highly interactive (guest messages, a maze game; more games later). Pixel-art style, modelled on afvalcafe.github.io (`afvalcafe/afvalcafe.github.io`, see its `src/pond.ts` for a mature example).

Status: all pages built (home with musicians, forum, yearbook, gifts, diet, master of ceremonies, song requests, congratulations). Placeholder copy is lorem ipsum. Details: `README.md`, `docs/backend.md`, `docs/pixel-art.md`, `docs/pages.md`.

## Stack
- Vite 8 + TypeScript (strict), no framework. Plain HTML pages + one TS entry per concern.
- Fonts: Press Start 2P (`@fontsource`) for headings/buttons; system font for body text (readability).
- "Backend": `pages-storage` (github.com/barton-muller/pages-storage, pinned tag in `package.json`; current upstream name is git-as-backend) over the git repo `barton-muller/tjoortje-storage`: one JSON file per collection, one commit per write, merged by id and retried on conflict. The browser never holds the real GitHub token — it holds a revocable share id+secret for `git-as-backend-central` (gacb, a private Cloudflare Worker), which holds the token encrypted and proxies reads/writes within that share's permission. Local (`localStorage`) in `npm run dev`, in tests, and whenever `src/config.json` has no `gacb` key; production builds with one use the repo through gacb. See `docs/backend.md`.

## Layout
- Pages (all in the repo root): `index.html` (home), `plannen.html` (forum), `smoelenboekje.html`, `cadeaus.html`, `dieetwensen.html`, `contact.html` (master of ceremonies), `verzoeknummers.html`, `felicitaties.html`. Every `.html` in the root is built automatically (`vite.config.ts`). Per-page behaviour: see `docs/pages.md`.
- `src/site.ts`: the page list (menu everywhere, buttons on home) and the values still to fill in (`DIET_FORM_URL`, `CEREMONY_MASTER_EMAIL`). A new page: add it here too.
- `src/nav.ts`: menu bar on the sub pages. `src/home.ts`: home page (menu buttons, musicians, click starts the duet).
- `src/musicians.ts`: Tjeerd (cello) and Noortje (bassoon) drawn procedurally on 56x72 canvases. `src/audio.ts` + `src/tunes.ts`: Web Audio synth and the tunes (duet = Bridal Chorus, written from memory: check by ear).
- `src/scene.ts`: the home page's pixel-art scene (`<canvas id="scene">`): dusk sky, Domtoren, canal houses, road with a car (flag alternates ES/IE/IT), canal with boat, twinkling string lights, hill. Static layer rebuilt on resize, dynamic layer per frame; shares the sky and string lights (`src/dusk.ts`) with `sky.ts`.
- `src/sky.ts`: the backdrop of every other page (`<canvas id="sky">`, fixed): the same dusk sky, stars and string lights plus a skyline silhouette; low-res buffer scaled up with CSS `image-rendering: pixelated`. `src/dusk.ts`: the shared sky/string-light drawing. `src/pixel.ts`: `pixelScale()`, `rgb()`, `--px`. `src/random.ts`: seedable `mulberry`.
- `src/stage.ts`: the two musicians on two canvases plus the duet (used by `home.ts` and `route.ts`). `src/maze.ts` (pure maze generator/solver, importable from tests) + `src/route.ts`: the route game on `smoelenboekje.html`.
- `src/store.ts`: picks the backend and exports `store` (`list(collection)` / `add(collection, data)`). Everything that persists goes through it. `src/repo-store.ts`: the data layer over pages-storage, unaware of gacb. `src/gacb-store.ts`: a pages-storage `Store` implementation that proxies through gacb instead of calling GitHub directly.
- `src/feed.ts`: a store collection shown as a list (cache, optimistic add, validation hooks). Guestbook (`guestbook.ts`), forum (`plans.ts`) and song requests (`requests.ts`) are built on it. Template for new data-backed features.
- `src/crypto.ts`: AES-GCM + PBKDF2 for the forum (client-side encryption, so the couple can't read it).
- `src/config.json`: `{gacb: {endpoint, shareId, secret}, forumCheck (hash of the forum key)}`. Written by `tools/setup_gacb.py` and `tools/set_forum_password.py`; committed.
- `src/style.css`: all styles. `public/`: static files (`photos/`, favicon).
- `tests/`: `smoke.spec.ts` (all pages, home clicks, route game, forum encryption, requests; local store), `repo-store.spec.ts` (data layer vs `memoryStore()`), `crypto.spec.ts` (also checks the Python tool derives the same check value).

## Commands
- `npm run dev`: dev server
- `npm run build`: `tsc --noEmit` then `vite build` (this is what CI runs)
- `npm test`: Playwright (builds, serves on :4173). In cloud sessions use `CHROMIUM_PATH=/opt/pw-browsers/chromium npm test` (browsers can't be downloaded there).

## Rules
- **Relative base.** `base: './'` so the site works on `<owner>.github.io/tjoortje.nl` and on tjoortje.nl. Therefore pages live in the repo root, never in subfolders, and asset URLs are relative (static assets go in `public/`; from TS load them as `${import.meta.env.BASE_URL}sprites/x.png`).
- **Never `innerHTML` with data from the store.** Anyone can read the gacb share secret from the shipped JS and write to the data repo (same blast radius as a leaked token: limited to `tjoortje-storage`, revocable without redeploying). Render with `textContent`/`createElement`, validate shape and clamp length on read (see `toWish`). Treat store contents as untrusted input.
- **Persisted data goes through `store.ts`** with a new collection name (`[a-z0-9-]+`) and a typed record. Don't call the GitHub API from feature code, and don't call gacb directly either — `gacb-store.ts` is the only thing that does. Merge, retry and commit-per-write come from pages-storage's `syncFiles`; don't hand-roll GitHub calls. Records are `{at, updatedAt, data, deleted?}` by id; moderate by tombstone (`deleted: true`, bump `updatedAt`). Data lives in a separate repo on purpose: never point the share at this repo (a commit per message would redeploy the site, and write access to the site repo could rewrite the site's code).
- **Pixel art rules.** Draw into a low-res buffer, scale by a whole number of device pixels (`pixelScale()`), `image-rendering: pixelated`, hard 3-4px borders, no blur, border-radius, gradients or smooth transitions on pixel elements. Fixed small palettes per scene. Respect `prefers-reduced-motion` (draw a still frame). Mobile first: most guests will open it on a phone; there must be no horizontal scroll.
- **Language.** Code, identifiers, comments, CSS classes in English. Rendered copy (HTML text, alt text, aria-labels, button text, titles) in Dutch.
- Never put real secrets in the repo. The only credential in the repo is the gacb share secret in `src/config.json`; it is public by design (same reasoning as the old obfuscated token: it's limited to the data repo through gacb's permission, and revocable without a redeploy if it ever needs to be). Don't widen the share's permission beyond what `tjoortje-storage` needs.
- **The forum secret** is never in the repo (only `forumCheck`, a hash of the derived key, which allows offline guessing: pick a long passphrase). Changing it makes existing forum messages unreadable. The forum stays closed on the live site until `forumCheck` is set.
- Don't commit `node_modules/`, `dist/`, `test-results/`.

## Adding things
- **New page**: copy a sub page (canvas, `<nav id="nav">`, `main`, scripts `sky.ts` + `nav.ts` + own script), add it to `PAGES` in `src/site.ts` and to the list in `tests/smoke.spec.ts`. Link with relative hrefs.
- **New data feature**: copy `guestbook.ts` (record type, `toX` validator, `createFeed`, render with `textContent`). Anything the couple must not read goes through `crypto.ts` like `plans.ts`; the repo and the gacb share are theirs/ours, not private.
- **New game**: own page + own `src/<game>.ts` + canvas using `pixelScale()`; keep game loop, input and rendering separable so the logic can be unit-tested; scores can be a store collection (needs a validator and caps, since anyone can write fake scores: never treat them as secure).
- **Test**: extend `tests/smoke.spec.ts` (pages, local store), `tests/repo-store.spec.ts` (data layer, `memoryStore()`) or `tests/crypto.spec.ts`; tests must run without a gacb share (the test build sets `VITE_LOCAL_STORE=1`).
- **Update pages-storage**: bump the tag in `package.json` (`npm install git+https://github.com/barton-muller/pages-storage.git#vX.Y.Z`); read its CHANGELOG first, 0.x minors may break the API.

## Deploy
`.github/workflows/deploy.yml`: on push to `main`, `npm ci && npm run build`, publish `dist/` to Pages. Repo Settings → Pages → Source must be "GitHub Actions". Custom domain and DNS are configured in GitHub settings, not in the repo (see README).

## Git
Work directly on `main` and push to `main` (no feature branches, no PRs). Every push to `main` deploys, so run `npm run build` (and `npm test` when behaviour changed) before pushing. Stage specific files. Only commit when asked.
