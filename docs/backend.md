# Backend

There is no server. The browser talks to the GitHub gist API directly through `src/store.ts`.

## Data model

A **collection** is a name (`[a-z0-9-]+`, e.g. `wishes`). Each **record** is one file in the gist:

```
wishes.<id>.json   →  {"at": <epoch ms>, "data": { ...feature-specific... }}
_meta.json            (ignored; a gist cannot be created empty)
```

- `store.add(collection, data)` PATCHes the gist with just the new file. Concurrent guests never overwrite each other (a single shared JSON file would lose messages in a read-modify-write race).
- `store.list(collection)` GETs the gist once and returns the matching files, newest first. Unparseable files are skipped.
- No edit or delete from the site. Moderate by editing the gist on gist.github.com (delete the file).

Limits: the gist API lists at most 300 files per gist, and each page load is one authenticated request (5000/hour budget, plenty). For more records or per-collection scaling, use one gist per collection (extend `config.json` and `gistStore`).

## Adding a feature

```ts
interface Score { name: string; points: number }
const e = await store.add<Score>('scores', { name, points });
const all = (await store.list<unknown>('scores')).map(toScore).filter((x) => x !== null);
```

Write a `toX` validator that checks types and clamps lengths/ranges, as `toWish` does in `guestbook.ts`.

## Security model (read this)

The token ships inside the public JavaScript. `encode` is XOR obfuscation that only keeps GitHub secret scanning from revoking it automatically. Anyone who looks can recover it. So:

- **The token can read, edit and delete every gist of the account that owns it** (the `gist` scope is account-wide; fine-grained tokens do not support gists). Reusing the pixies token means one leaked token endangers pixies' data and the wedding messages, and the other way round.
- Anyone can post arbitrary or fake data, bypassing the form. Hence: render with `textContent`, validate on read, never trust scores, and treat the gist as a guestbook, not a database of record.
- Messages are readable by anyone who finds the gist id, secret or not. Don't collect anything private (addresses, dietary needs, RSVPs with contact details) this way.

Recommended hardening, cheap: create a **separate throwaway GitHub account**, make a classic token with only the `gist` scope there, and use that for tjoortje.nl (`python3 tools/setup_gist.py` without `--from-pixies`). A leak then costs nothing but the guestbook. If you reuse the pixies token anyway, accept that vandalism of all your gists is possible, and keep a copy of anything you care about.

For private data or real access control (RSVP, admin) a proper backend is needed (e.g. Cloudflare Worker + KV or a form service). `Store` is the seam: implement the same two methods against it and swap the export at the bottom of `store.ts`.

## Local mode

If `src/config.json` has no `gistId`/`t`, `store` is a `localStorage` implementation of the same interface. Dev and the Playwright tests use it, so no token is ever needed to work on the site.
