// A list of records from a store collection, shown newest first in a <ul>: cached copy first,
// then the real list; new items appear at once ("saving") while the commit runs in the background.
// Used by the guestbook, the forum and the song requests. Data from the store is untrusted: it goes
// through `decode` (optional) and `parse` (validates shape and clamps lengths) before rendering.

import { store, type Entry } from './store';

export interface FeedOptions<T> {
  collection: string;
  list: HTMLElement;
  status: HTMLElement;
  parse(data: unknown): T | null;
  render(item: T, at: number, saving: boolean): HTMLLIElement;
  encode?(item: T): Promise<unknown>;
  decode?(data: unknown): Promise<unknown>;
}

interface Shown<T> {
  id: string;
  at: number;
  item: T;
}

export interface Feed<T> {
  load(): Promise<void>;
  add(item: T): Promise<boolean>;
  items(): T[];
}

const cacheKey = (collection: string) => `tjoortje.cache.${collection}`;

function readCache(collection: string): Entry<unknown>[] {
  try {
    const list = JSON.parse(localStorage.getItem(cacheKey(collection)) ?? '[]') as Entry<unknown>[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeCache(collection: string, entries: Entry<unknown>[]) {
  try {
    localStorage.setItem(cacheKey(collection), JSON.stringify(entries.slice(0, 200)));
  } catch {
    // the cache is only a speed-up
  }
}

export function createFeed<T>(o: FeedOptions<T>): Feed<T> {
  const decode = o.decode ?? (async (d: unknown) => d);
  const encode = o.encode ?? (async (i: T) => i);
  let raw: Entry<unknown>[] = [];
  let shown: Shown<T>[] = [];
  let pending = 0;

  // Don't let a guest close the tab while something is still being saved.
  window.addEventListener('beforeunload', (e) => {
    if (pending) e.preventDefault();
  });

  async function toShown(entries: Entry<unknown>[]): Promise<Shown<T>[]> {
    const out: Shown<T>[] = [];
    for (const e of entries) {
      try {
        const item = o.parse(await decode(e.data));
        if (item) out.push({ id: e.id, at: e.at, item });
      } catch {
        // unreadable (corrupt, or encrypted with another key): skip
      }
    }
    return out;
  }

  function show(items: Shown<T>[]) {
    shown = items;
    o.list.replaceChildren(...items.map((s) => o.render(s.item, s.at, false)));
  }

  async function load() {
    raw = readCache(o.collection);
    const cached = await toShown(raw);
    if (cached.length) show(cached);

    if (store.kind === 'local') o.status.textContent = 'Testmodus: berichten blijven alleen in deze browser.';
    else if (!cached.length) o.status.textContent = 'Laden…';
    try {
      const entries = await store.list<unknown>(o.collection);
      const items = await toShown(entries);
      const saving = [...o.list.querySelectorAll('li.saving')];
      raw = entries;
      show(items);
      o.list.prepend(...saving);
      writeCache(o.collection, entries);
      if (store.kind === 'repo') o.status.textContent = items.length || saving.length ? '' : 'Wees de eerste!';
    } catch {
      if (!cached.length) o.status.textContent = 'Laden lukt nu niet. Probeer het later nog eens.';
    }
  }

  async function add(item: T): Promise<boolean> {
    const at = Date.now();
    const li = o.render(item, at, true);
    li.classList.add('saving');
    o.list.prepend(li);
    pending++;
    try {
      const entry = await store.add(o.collection, await encode(item));
      li.replaceWith(o.render(item, entry.at, false));
      shown = [{ id: entry.id, at: entry.at, item }, ...shown];
      raw = [entry, ...raw];
      writeCache(o.collection, raw);
      return true;
    } catch {
      li.remove();
      o.status.textContent = 'Versturen is niet gelukt. Je tekst staat er nog, probeer het nog eens.';
      return false;
    } finally {
      pending--;
    }
  }

  return { load, add, items: () => shown.map((s) => s.item) };
}
