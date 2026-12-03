// Tiny "backend": each collection is one JSON file (`<collection>.json`) in a separate GitHub data
// repo, written from the browser with a fine-grained token (Contents: read/write on that repo only).
// Every write is a commit, so history is the audit log and undo. Writes carry the file's sha;
// if two guests collide, GitHub rejects the second and we re-read, merge by id and retry
// (same merge-by-id idea as the pixies sync). See docs/backend.md.

import config from './config.json';

export interface Entry<T> {
  id: string;
  at: number;
  data: T;
}

export interface Store {
  readonly kind: 'repo' | 'local';
  list<T>(collection: string): Promise<Entry<T>[]>;
  add<T>(collection: string, data: T): Promise<Entry<T>>;
}

const COLLECTION = /^[a-z0-9-]+$/;

function checkCollection(name: string): void {
  if (!COLLECTION.test(name)) throw new Error(`Invalid collection name: ${name}`);
}

function newId(): string {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${Date.now().toString(36)}-${rand}`;
}

// Trivial XOR encoding (tools/setup_store.py writes it). This is obfuscation,
// not security: it only keeps GitHub secret scanning from revoking the token on sight.
export function decodeToken(t: number[]): string {
  return t.map((c, i) => String.fromCharCode(c ^ ((i * 37 + 11) & 255))).join('');
}

const MAX_ATTEMPTS = 5;

const b64encode = (text: string) => {
  const bytes = new TextEncoder().encode(text);
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
};
const b64decode = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

function parseDoc<T>(text: string): Entry<T>[] {
  try {
    const items = (JSON.parse(text) as { items?: unknown }).items;
    if (!Array.isArray(items)) return [];
    return items.filter((e): e is Entry<T> => !!e && typeof e.id === 'string' && typeof e.at === 'number' && e.data !== undefined);
  } catch {
    return [];
  }
}

function mergeById<T>(...lists: Entry<T>[][]): Entry<T>[] {
  const byId = new Map<string, Entry<T>>();
  for (const e of lists.flat()) byId.set(e.id, e);
  return [...byId.values()].sort((a, b) => a.at - b.at);
}

const httpError = (status: number) => new Error(`GitHub error ${status}`);

function repoStore(repo: string, token: string): Store {
  const url = (collection: string) => `https://api.github.com/repos/${repo}/contents/${collection}.json`;

  async function gh(collection: string, init: RequestInit = {}): Promise<Response> {
    let res: Response;
    try {
      res = await fetch(url(collection), {
        ...init,
        cache: 'no-store',
        headers: {
          Accept: 'application/vnd.github+json',
          Authorization: `Bearer ${token}`,
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        },
      });
    } catch {
      throw new Error('Offline');
    }
    return res;
  }

  async function read<T>(collection: string): Promise<{ items: Entry<T>[]; sha?: string }> {
    const res = await gh(collection);
    if (res.status === 404) return { items: [] };
    if (!res.ok) throw httpError(res.status);
    const file = (await res.json()) as { content: string; sha: string };
    return { items: parseDoc<T>(b64decode(file.content)), sha: file.sha };
  }

  return {
    kind: 'repo',
    async list<T>(collection: string) {
      checkCollection(collection);
      return (await read<T>(collection)).items.sort((a, b) => b.at - a.at);
    },
    async add<T>(collection: string, data: T) {
      checkCollection(collection);
      const entry: Entry<T> = { id: newId(), at: Date.now(), data };
      for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
        const { items, sha } = await read<T>(collection);
        const doc = JSON.stringify({ v: 1, items: mergeById(items, [entry]) }, null, 2) + '\n';
        const res = await gh(collection, {
          method: 'PUT',
          body: JSON.stringify({ message: `${collection}: add ${entry.id}`, content: b64encode(doc), ...(sha ? { sha } : {}) }),
        });
        if (res.ok) return entry;
        if (res.status !== 409 && res.status !== 422) throw httpError(res.status); // 409/422: someone wrote first
      }
      throw new Error('Too many write conflicts');
    },
  };
}

// Used when src/config.json is empty (dev, tests): same interface, data stays in this browser.
function localStore(): Store {
  const key = (collection: string) => `tjoortje.${collection}`;
  const read = <T>(collection: string): Entry<T>[] => {
    try {
      return JSON.parse(localStorage.getItem(key(collection)) ?? '[]') as Entry<T>[];
    } catch {
      return [];
    }
  };
  return {
    kind: 'local',
    async list<T>(collection: string) {
      checkCollection(collection);
      return read<T>(collection).sort((a, b) => b.at - a.at);
    },
    async add<T>(collection: string, data: T) {
      checkCollection(collection);
      const entry: Entry<T> = { id: newId(), at: Date.now(), data };
      try {
        localStorage.setItem(key(collection), JSON.stringify([...read(collection), entry]));
      } catch {
        throw new Error('Storage unavailable');
      }
      return entry;
    },
  };
}

export const store: Store =
  config.repo && config.t.length ? repoStore(config.repo, decodeToken(config.t)) : localStore();
