# Backend

No server. The browser reads and writes a git repo, `barton-muller/tjoortje-storage`, through [pages-storage](https://github.com/barton-muller/pages-storage) (pinned to a tag in `package.json`; its guide covers hosts, merging and limits). `src/repo-store.ts` is the data layer on top of it; `src/store.ts` picks it or the local fallback.

## Why this mode of pages-storage

pages-storage is built for people who sign in and keep data in *their own* repo. Wedding guests have no accounts and write into *our* repo, so we use its token mode: `storeFromUrl(url, { token })` with one site-owned fine-grained token shipped in the page. We reuse its stores, `syncFiles` and `mergeRecords`; we don't use its GitHub-App sign-in or relay.

## Data model

A **collection** is a name (`[a-z0-9-]+`, e.g. `wishes`) and one file, `<collection>.json`:

```json
{"v": 1, "items": {"<id>": {"at": 1767000000000, "updatedAt": 1767000000000, "data": { }}}}
```

- `store.list(collection)`: syncs, returns records newest first (tombstoned ones hidden).
- `store.add(collection, data)`: syncs with the new record: three-way merge by id against what others committed meanwhile, **one commit**, retry on conflict (pages-storage `syncFiles`). No message is lost when guests collide. Layout is sorted and pretty-printed, so each commit diff shows only the added record.
- A list on an empty repo commits nothing; a list never rewrites a file just to reformat it.
- Moderation: edit the file on github.com. To remove a record set `"deleted": true` and bump `updatedAt` (a tombstone, so a merge from a stale page can't bring it back). Or revert the commit.
- Limits: files up to ~1 MB (thousands of messages), every save is a commit, GitHub rate limits apply per token (5000/hour). The repo must have a first commit (pages-storage can't write to a totally empty repo); it has a README.

## Speed

Each GitHub API call is a sequential round trip (~100–250 ms). pages-storage's git-data sync costs about 4 calls to read and 8 more to write, so the page avoids it where it can:

- **Read: one request.** The first `list` fetches `wishes.json` through the contents API (`peek` in `store.ts`) and seeds the sync state from it (the contents `sha` is the same blob id the sync uses). No host detection, no git sync.
- **Cached list.** `guestbook.ts` shows the last list from `localStorage` instantly, then refreshes.
- **Optimistic post.** A message appears at once as "wordt opgeslagen…" and the commit happens in the background (`beforeunload` warns if the guest leaves meanwhile). On failure the message is removed and the text restored.
- The write is still the full `syncFiles` (merge, one commit, retry on conflict). If it ever needs to be faster than ~1–2 s, a contents-API `PUT` with the file's `sha` is one call, at the cost of owning the retry loop.

Making the repo public wouldn't help: `raw.githubusercontent.com` is cached for ~5 minutes (new messages wouldn't show) and unauthenticated API calls are limited to 60/hour per IP (a venue's shared wifi).

## Setup

1. Fine-grained token (GitHub → Settings → Developer settings → Fine-grained tokens): **only** `tjoortje-storage`, permission **Contents: Read and write**, expiry shortly after the wedding.
2. `python3 tools/setup_store.py`, paste the token. It checks the token reaches the repo and writes `src/config.json` (`{repo, t}`). Commit it.

Keep data in its own repo: a commit per message in the site repo would redeploy the site each time, and a token with write access to the site repo could rewrite the site itself.

## Security model

The token ships in the public JavaScript. `decodeToken`'s XOR encoding only stops GitHub secret scanning from auto-revoking it; anyone who looks can recover it. So:

- The token reaches only `tjoortje-storage`. Worst case: messages edited or deleted, recoverable from git history. Accepted: the site is shared by link only.
- Anyone with the token can write arbitrary data bypassing the form. Hence: render with `textContent`, validate on read (`toWish`), never trust scores.
- Treat everything in the repo as public. No private data (addresses, dietary needs). For RSVP or real access control a real backend is needed; `Store` in `repo-store.ts` is the seam.

## Adding a feature

```ts
interface Score { name: string; points: number }
const e = await store.add<Score>('scores', { name, points });
const all = (await store.list<unknown>('scores')).map(toScore).filter((x) => x !== null);
```

Write a `toX` validator that checks types and clamps lengths and ranges, like `toWish` in `guestbook.ts`. Each collection is its own file.

## Tests

`tests/repo-store.spec.ts` runs the data layer against pages-storage's `memoryStore()`: empty list, add, collisions at the worst moment, tombstones, garbage in the file. `tests/smoke.spec.ts` runs the page against the local fallback.

## Local mode

`store` is a `localStorage` implementation of the same interface when `src/config.json` has no token, in `npm run dev` (even with a token, so nobody posts real messages by accident; `VITE_REPO_STORE=1 npm run dev` uses the real repo) and in the tests (`VITE_LOCAL_STORE=1` at build). The page says "Testmodus".
