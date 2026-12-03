# Pages

The home page has its own scene (`scene.ts`); every other page shares the dusk sky backdrop (`sky.ts`, same sky and string lights) and the menu (`nav.ts`, list in `src/site.ts`). Copy is Dutch, code English.

| Page | File | What it does | Data |
| --- | --- | --- | --- |
| Home | `index.html`, `home.ts` | Intro, menu buttons in the middle, Noortje (bassoon) left and Tjeerd (cello) right. Click either one: the duet ("Daar komt de bruid"). Background is `scene.ts`: Utrecht dusk with Domtoren, canal, boat, car with alternating Spanish/Irish/Italian flag, string lights, green hill. | none |
| Snode plannen smeden | `plannen.html`, `plans.ts` | Guest forum the couple can't read. Unlock with a shared secret; messages are AES-GCM encrypted in the browser. Wrong secret: nothing readable. | collection `plans` (ciphertext only) |
| Smoelenboekje | `smoelenboekje.html`, `route.ts` | School-yearbook portraits (`public/photos/`) with a short text (lorem ipsum for now), and below it the route game: a top-down map with a maze of roads between Utrecht (bottom left) and Amersfoort (top right). Hold the mouse or a finger down on one city and draw the line to the other; walls block it, moving back over the line takes it back. On arrival Tjeerd and Noortje appear over the map and play the duet (`stage.ts`). "Nieuw doolhof" makes a new random maze; `?maze=<n>` fixes it (used by the test). Maze logic is in `maze.ts`. | none |
| Cadeaus | `cadeaus.html` | Lorem ipsum, to be written. | none |
| Dieetwensen | `dieetwensen.html`, `diet.ts` | Button to a Google Form (`DIET_FORM_URL` in `site.ts`). | none |
| Ceremoniemeester | `contact.html`, `contact.ts` | Form that opens the guest's mail app (`mailto:` to `CEREMONY_MASTER_EMAIL`). Deliberately not stored in the repo, which the couple can read. | none |
| Verzoeknummers | `verzoeknummers.html`, `requests.ts` | Search iTunes (cover art, no API key) or enter by hand; requests stay on the page for everybody, with the cover. Duplicates are refused. | collection `songs` |
| Felicitaties | `felicitaties.html`, `guestbook.ts` | Congratulations messages. | collection `wishes` |

## Musicians

Drawn in code (`musicians.ts`) after the photos: Tjeerd bald with brown side hair, stubble, grey-green jacket and dotted shirt; Noortje light brown ponytail, teal flowery top under an oversized camel blazer, wide-leg trousers, sneakers, hoop earring (blows into the bassoon while playing). Canvases are 56x72 pixels, scaled by a whole number of device pixels in `home.ts` (as large as the layout allows). To redraw: edit the `tjeerd()` / `noortje()` functions, or replace them with a PNG sprite sheet drawn with `drawImage` and `imageSmoothingEnabled = false` (see `docs/pixel-art.md`).

Sound is synthesised (`audio.ts`): sawtooth through a filter with delayed vibrato. Tunes (`tunes.ts`) are public domain: Wagner's Bridal Chorus (duet, played whichever musician is clicked; notes written from memory, only the opening verified: check by ear). Real recordings would sound better: load them with `fetch` + `decodeAudioData` and start/stop them in `home.ts` where `play()` is called.

## Forum encryption

`crypto.ts`: key = PBKDF2-SHA256 (250k rounds, fixed salt) of the secret; each message is AES-GCM with a random IV. `tools/set_forum_password.py` writes `forumCheck` (SHA-256 of the derived key) to `config.json` so typos are rejected before posting. Limits: names and timestamps of messages are not secret (timestamps are plain), the forum is only as private as the secret, and the check hash allows offline guessing of a weak secret. Whoever has the secret can read everything, including the person who set it up.

## Song requests and iTunes

`requests.ts` calls `https://itunes.apple.com/search` straight from the browser. Cover URLs from the store are only accepted from `*.mzstatic.com` over https. If the search is ever blocked, guests can use the manual form (no cover).
