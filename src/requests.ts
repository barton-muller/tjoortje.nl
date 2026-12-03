// Song requests. Guests search iTunes (no key, returns album art) or type a song in by hand; every
// request stays on the page for all guests, with the cover where we have one.

import { createFeed } from './feed';

interface Song {
  title: string;
  artist: string;
  art?: string;
}

interface ItunesHit {
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
}

const MAX = 80;

// Covers come from the store, i.e. from anyone: only accept https images from Apple's CDN.
function safeArt(url: unknown): string | undefined {
  if (typeof url !== 'string') return undefined;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname.endsWith('.mzstatic.com') ? u.href : undefined;
  } catch {
    return undefined;
  }
}

function toSong(d: unknown): Song | null {
  const s = d as Partial<Song> | null;
  if (!s || typeof s.title !== 'string' || typeof s.artist !== 'string') return null;
  return { title: s.title.slice(0, MAX), artist: s.artist.slice(0, MAX), art: safeArt(s.art) };
}

function cover(art: string | undefined, size: number) {
  const box = document.createElement('div');
  box.className = 'cover';
  if (art) {
    const img = document.createElement('img');
    img.src = art.replace(/\/\d+x\d+bb\./, `/${size}x${size}bb.`);
    img.alt = '';
    img.width = 56;
    img.height = 56;
    img.loading = 'lazy';
    img.referrerPolicy = 'no-referrer';
    box.append(img);
  }
  return box;
}

function describe(s: Song, extra?: string) {
  const text = document.createElement('div');
  const title = document.createElement('strong');
  title.textContent = s.title;
  const artist = document.createElement('span');
  artist.textContent = s.artist;
  text.append(title, document.createElement('br'), artist);
  if (extra) {
    const note = document.createElement('small');
    note.textContent = ` ${extra}`;
    text.append(note);
  }
  return text;
}

function renderSong(s: Song, _at: number, saving: boolean) {
  const li = document.createElement('li');
  li.append(cover(s.art, 200), describe(s, saving ? 'wordt opgeslagen…' : undefined));
  return li;
}

const searchForm = document.querySelector<HTMLFormElement>('#song-search');
const results = document.querySelector<HTMLUListElement>('#song-results');
const manualForm = document.querySelector<HTMLFormElement>('#song-manual');
const listEl = document.querySelector<HTMLUListElement>('#songs');
const statusEl = document.querySelector<HTMLElement>('#song-status');

if (searchForm && results && manualForm && listEl && statusEl) {
  const status: HTMLElement = statusEl;
  const feed = createFeed<Song>({ collection: 'songs', list: listEl, status, parse: toSong, render: renderSong });
  void feed.load();

  const same = (a: Song, b: Song) =>
    a.title.toLowerCase() === b.title.toLowerCase() && a.artist.toLowerCase() === b.artist.toLowerCase();

  async function request(song: Song): Promise<boolean> {
    if (feed.items().some((s) => same(s, song))) {
      status.textContent = 'Dit nummer is al doorgegeven. Goede smaak, dus.';
      return true;
    }
    status.textContent = '';
    const ok = await feed.add(song);
    if (ok) status.textContent = `Doorgegeven: ${song.title}`;
    return ok;
  }

  searchForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const q = (searchForm.elements.namedItem('q') as HTMLInputElement).value.trim();
    if (!q) return;
    results.replaceChildren();
    status.textContent = 'Zoeken…';
    try {
      const res = await fetch(`https://itunes.apple.com/search?${new URLSearchParams({ term: q, media: 'music', entity: 'song', limit: '6', country: 'NL' })}`);
      if (!res.ok) throw new Error(String(res.status));
      const hits = ((await res.json()) as { results?: ItunesHit[] }).results ?? [];
      const songs = hits
        .map((h): Song | null => (h.trackName && h.artistName ? toSong({ title: h.trackName, artist: h.artistName, art: h.artworkUrl100 }) : null))
        .filter((s): s is Song => s !== null);
      status.textContent = songs.length ? 'Tik op een nummer om het door te geven.' : 'Niets gevonden. Probeer het hieronder zelf in te voeren.';
      for (const s of songs) {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'song-pick';
        btn.append(cover(s.art, 200), describe(s));
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          if (await request(s)) results.replaceChildren();
          else btn.disabled = false;
        });
        li.append(btn);
        results.append(li);
      }
    } catch {
      status.textContent = 'Zoeken lukt nu niet. Voer het nummer hieronder zelf in.';
    }
  });

  manualForm.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const title = (manualForm.elements.namedItem('title') as HTMLInputElement).value.trim();
    const artist = (manualForm.elements.namedItem('artist') as HTMLInputElement).value.trim();
    if (!title || !artist) return;
    if (await request({ title: title.slice(0, MAX), artist: artist.slice(0, MAX) })) manualForm.reset();
  });
}
