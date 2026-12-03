# Backend

There is no server. The browser talks to the GitHub contents API directly through `src/store.ts`.

## Data model

A **collection** is a name (`[a-z0-9-]+`, e.g. `wishes`). Each collection is **one JSON file** in a separate data repo, one commit per write:

```
wishes.json  →  {"v": 1, "items": [{"id": "...", "at": <epoch ms>, "data": { ...feature-specific... }}]}
```

- `store.list(collection)`: one GET, newest first. A missing file is an empty collection.
- `store.add(collection, data)`: GET (gets the file's `sha`), append, PUT with that `sha`. If someone else wrote in between, GitHub answers 409/422; the store re-reads, **merges by id** and retries (max 5 times). No message is lost.
- History is free: every message is a commit in the data repo. Undo vandalism or a mistake by reverting a commit or editing `wishes.json` on github.com. There is no edit or delete from the site.

Limits: the contents API returns files up to 1 MB inline (thousands of messages; plenty). Authenticated requests: 5000/hour.

## Why a separate data repo

Every push to `tjoortje.nl`'s `main` deploys the site, so a commit per message would redeploy constantly. More importantly, a token with write access to the *site* repo can rewrite the site's own code. Keep the data in its own repo (e.g. `barton-muller/tjoortje-data`, private is fine) so the token can only ever touch that.

## Setup

1. Create the repo `tjoortje-data` (empty, private; add a README so the default branch exists).
2. GitHub → Settings → Developer settings → Fine-grained tokens → generate: **only that repo**, permission **Contents: Read and write**, expiry shortly after the wedding.
3. `python3 tools/setup_store.py --repo barton-muller/tjoortje-data` (paste the token when asked) → writes `src/config.json`; commit it.

## Adding a feature

```ts
interface Score { name: string; points: number }
const e = await store.add<Score>('scores', { name, points });
const all = (await store.list<unknown>('scores')).map(toScore).filter((x) => x !== null);
```

Write a `toX` validator that checks types and clamps lengths/ranges, as `toWish` does in `guestbook.ts`. Each collection is its own file, so busy collections don't slow down others.

## Security model

The token ships inside the public JavaScript. `encode` is XOR obfuscation that only keeps GitHub secret scanning from revoking it automatically; anyone who looks can recover it. Consequences:

- The token can read and write **only the data repo** (fine-grained scope). Worst case: someone edits or deletes messages, recoverable from git history.
- Anyone who finds the token can post arbitrary or fake data, bypassing the form. Hence: render with `textContent`, validate on read, never trust scores.
- If the data repo is private, only holders of the token can read it; the token is public, so treat messages as public. Don't collect anything private (addresses, dietary needs) this way.
- The site is only shared by link, so this is an accepted risk. For private data or real access control (RSVP, admin) a real backend is needed (e.g. Cloudflare Worker + KV). `Store` is the seam: implement the same two methods and swap the export at the bottom of `store.ts`.

## Local mode

If `src/config.json` has no `repo`/`t`, `store` is a `localStorage` implementation of the same interface. Dev and the Playwright tests use it, so no token is needed to work on the site.
