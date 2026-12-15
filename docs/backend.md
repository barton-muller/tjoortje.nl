# Backend

No server of our own. The browser reads and writes a git repo, `barton-muller/tjoortje-storage`, through a small Worker, [git-as-backend-central](https://github.com/barton-muller/git-as-backend-central) (gacb), which in turn uses [git-as-backend](https://github.com/barton-muller/git-as-backend) (the current name of what this repo still calls `pages-storage`, pinned to a tag in `package.json`; its guide covers hosts, merging and limits). `src/repo-store.ts` is the data layer, unchanged by any of this; `src/store.ts` picks it (backed by `src/gacb-store.ts`) or the local fallback.

## Why gacb sits in the middle

pages-storage/git-as-backend is built for people who sign in and keep data in *their own* repo. Wedding guests have no accounts and write into *our* repo, so the real approach is its token mode: `storeFromUrl(url, { token })` with one site-owned fine-grained token. Shipping that token directly in the page's JS (the original setup) means anyone who opens devtools has read/write access to `tjoortje-storage` forever, revocable only by rotating the token and redeploying.

gacb removes that: the real fine-grained token is handed to gacb once (`tools/setup_gacb.py`), which holds it encrypted and proxies `read`/`readFiles`/`write` calls within a fixed permission (here, `rw` on the whole repo). The page ships a **share id + secret** instead of the token — revocable instantly by calling gacb's revoke endpoint, without touching GitHub at all. `src/gacb-store.ts` implements pages-storage's `Store` interface (`fetch/read/commit`, plus the stub fields `syncFiles` doesn't use) by calling gacb over HTTPS, so `repo-store.ts`'s `syncFiles`/`mergeRecords` merge logic needs no changes at all — it just talks to a different `Store`.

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

Each `gacb-store.ts` call is an HTTPS round trip to the Worker, which itself makes GitHub API calls on our behalf — slower than talking to GitHub directly (an extra hop), but the token never leaves gacb. The page avoids extra round trips where it can:

- **Cached list.** `guestbook.ts` shows the last list from `localStorage` instantly, then refreshes.
- **Optimistic post.** A message appears at once as "wordt opgeslagen…" and the commit happens in the background (`beforeunload` warns if the guest leaves meanwhile). On failure the message is removed and the text restored.
- The write is still the full `syncFiles` (merge, one commit, retry on conflict via gacb's `expectedRevision`). `gacb-store.ts` has no `peek` fast path (unlike the old direct-token setup) — the first `list` per page load goes through a full `read` proxy call instead of one GitHub contents-API request.

Making the repo public wouldn't help: `raw.githubusercontent.com` is cached for ~5 minutes (new messages wouldn't show) and unauthenticated API calls are limited to 60/hour per IP (a venue's shared wifi).

## Setup

1. Fine-grained token (GitHub → Settings → Developer settings → Fine-grained tokens): **only** `tjoortje-storage`, permission **Contents: Read and write**, expiry shortly after the wedding.
2. `python3 tools/setup_gacb.py`, paste the token. It creates a Mode 1 ("open") share on the deployed gacb Worker (`rw` permission on `tjoortje-storage`), and writes `src/config.json`'s `gacb` key (`{endpoint, shareId, secret}`) — never the token itself. Commit it.

Keep data in its own repo: a commit per message in the site repo would redeploy the site each time, and a token with write access to the site repo could rewrite the site itself.

## Security model

`config.json` ships a gacb share id + secret in the public JavaScript, not the real GitHub token. Anyone who looks can recover the secret (it's not meant to be hidden, same as the old token was), but it only lets them call gacb's `read`/`readFiles`/`write` proxy ops within the share's `rw` permission on `tjoortje-storage` — gacb itself (a private Cloudflare Worker, github.com/barton-muller/git-as-backend-central) holds the real token encrypted and never returns it. So:

- The share reaches only `tjoortje-storage`, same worst case as before: messages edited or deleted, recoverable from git history. Accepted: the site is shared by link only.
- Unlike a leaked token, this share can be revoked instantly (`POST /shares/:id/revoke` on the gacb Worker with the same secret) without rotating any GitHub credential or redeploying the site.
- Anyone with the share secret can still write arbitrary data bypassing the form (the permission is `rw`, not scoped to specific fields). Hence: render with `textContent`, validate on read (`toWish`), never trust scores.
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
