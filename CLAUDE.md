# tjoortje.nl

Wedding website of Tjeerd & Noortje. Static site on GitHub Pages at tjoortje.nl, built to become highly interactive (guest messages now; games, more pages later). Pixel-art style, modelled on afvalcafe.github.io (`afvalcafe/afvalcafe.github.io`, see its `src/pond.ts` for a mature example).

Status: skeleton. One page (`index.html`) with a pixel pond and a congratulations form. Visuals are placeholders meant to be replaced by the creative work. Details: `README.md`, `docs/backend.md`, `docs/pixel-art.md`.

## Stack
- Vite 8 + TypeScript (strict), no framework. Plain HTML pages + one TS entry per concern.
- Fonts: Press Start 2P (`@fontsource`) for headings/buttons; system font for body text (readability).
- "Backend": `pages-storage` (github.com/barton-muller/pages-storage, pinned tag in `package.json`) over the git repo `barton-muller/tjoortje-storage`: one JSON file per collection, one commit per write, merged by id and retried on conflict. Browser holds a fine-grained token limited to that repo. Local (`localStorage`) in `npm run dev`, in tests, and whenever `src/config.json` has no token; production builds with a token use the repo.

## Layout
- `index.html`: page shell. Every `.html` in the repo root is built automatically (`vite.config.ts`); a new page needs no config.
- `src/pond.ts`: the pixel-art canvas (`<canvas id="pond">`), low-res buffer scaled up with CSS `image-rendering: pixelated`.
- `src/pixel.ts`: `pixelScale()` (whole-device-pixel scale), `rgb()` colour helper, `--px` CSS variable. Shared by everything pixel-based, including future games.
- `src/store.ts`: picks the backend and exports `store` (`list(collection)` / `add(collection, data)`). Everything that persists goes through it.
- `src/repo-store.ts`: the data layer over pages-storage (`syncFiles`, `mergeRecords`). No config or DOM, unit-tested with `memoryStore()`.
- `src/guestbook.ts`: congratulations feature; the template for new data-backed features.
- `src/config.json`: `{repo (clone URL), t (encoded token)}`. Written by `tools/setup_store.py`; committed. Empty = local mode.
- `src/style.css`: all styles for now; split per page/feature when it grows (`src/<feature>.css`).
- `tools/setup_store.py`: validates the token/repo and writes the config.
- `tests/smoke.spec.ts`: Playwright, runs against the production build.

## Commands
- `npm run dev`: dev server
- `npm run build`: `tsc --noEmit` then `vite build` (this is what CI runs)
- `npm test`: Playwright (builds, serves on :4173). In cloud sessions use `CHROMIUM_PATH=/opt/pw-browsers/chromium npm test` (browsers can't be downloaded there).

## Rules
- **Relative base.** `base: './'` so the site works on `<owner>.github.io/tjoortje.nl` and on tjoortje.nl. Therefore pages live in the repo root, never in subfolders, and asset URLs are relative (static assets go in `public/`; from TS load them as `${import.meta.env.BASE_URL}sprites/x.png`).
- **Never `innerHTML` with data from the store.** Anyone can read the token from the shipped JS and write to the data repo. Render with `textContent`/`createElement`, validate shape and clamp length on read (see `toWish`). Treat store contents as untrusted input.
- **Persisted data goes through `store.ts`** with a new collection name (`[a-z0-9-]+`) and a typed record. Don't call the GitHub API from feature code. Merge, retry and commit-per-write come from pages-storage's `syncFiles`; don't hand-roll GitHub calls. Records are `{at, updatedAt, data, deleted?}` by id; moderate by tombstone (`deleted: true`, bump `updatedAt`). Data lives in a separate repo on purpose: never point the token at this repo (a commit per message would redeploy the site, and the token could rewrite the site's code).
- **Pixel art rules.** Draw into a low-res buffer, scale by a whole number of device pixels (`pixelScale()`), `image-rendering: pixelated`, hard 3-4px borders, no blur, border-radius, gradients or smooth transitions on pixel elements. Fixed small palettes per scene. Respect `prefers-reduced-motion` (draw a still frame). Mobile first: most guests will open it on a phone; there must be no horizontal scroll.
- **Language.** Code, identifiers, comments, CSS classes in English. Rendered copy (HTML text, alt text, aria-labels, button text, titles) in Dutch.
- Never put real secrets in the repo. The only credential in the repo is the obfuscated fine-grained token in `src/config.json`; it is public by design (obfuscation just avoids GitHub secret scanning auto-revoking it) and limited to the data repo. Don't widen its scope.
- Don't commit `node_modules/`, `dist/`, `test-results/`.

## Adding things
- **New page**: create `foo.html` in the root with `<script type="module" src="/src/foo.ts">`. Share `src/style.css` and `src/pixel.ts`. Link pages with relative hrefs (`foo.html`).
- **New data feature**: copy the shape of `guestbook.ts` (record type, `toX` validator, `store.add/list`, render with `textContent`).
- **New game**: own page + own `src/<game>.ts` + canvas using `pixelScale()`; keep game loop, input and rendering separable so the logic can be unit-tested; scores can be a store collection (needs a validator and caps, since anyone can write fake scores: never treat them as secure).
- **Test**: extend `tests/smoke.spec.ts` (page, local store) or `tests/repo-store.spec.ts` (data layer, `memoryStore()`); tests must run without a token.
- **Update pages-storage**: bump the tag in `package.json` (`npm install git+https://github.com/barton-muller/pages-storage.git#vX.Y.Z`); read its CHANGELOG first, 0.x minors may break the API.

## Deploy
`.github/workflows/deploy.yml`: on push to `main`, `npm ci && npm run build`, publish `dist/` to Pages. Repo Settings → Pages → Source must be "GitHub Actions". Custom domain and DNS are configured in GitHub settings, not in the repo (see README).

## Git
Work directly on `main` and push to `main` (no feature branches, no PRs). Every push to `main` deploys, so run `npm run build` (and `npm test` when behaviour changed) before pushing. Stage specific files. Only commit when asked.
