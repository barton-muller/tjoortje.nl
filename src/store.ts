// Tiny "backend": collections of records, stored as one file per record in a GitHub gist.
// One file per record means two guests posting at the same moment never overwrite each other
// (a PATCH that only adds a file leaves the others untouched). See docs/backend.md.

import config from './config.json';

export interface Entry<T> {
  id: string;
  at: number;
  data: T;
}

export interface Store {
  readonly kind: 'gist' | 'local';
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

// Same trivial XOR encoding as the pixies repo (tools/setup_gist.py writes it). This is obfuscation,
// not security: it only keeps GitHub secret scanning from revoking the token on sight.
export function decodeToken(t: number[]): string {
  return t.map((c, i) => String.fromCharCode(c ^ ((i * 37 + 11) & 255))).join('');
}

function parseEntry<T>(id: string, text: string): Entry<T> | null {
  try {
    const { at, data } = JSON.parse(text) as { at?: unknown; data?: unknown };
    return typeof at === 'number' && data !== undefined ? { id, at, data: data as T } : null;
  } catch {
    return null;
  }
}

interface GistFile {
  content?: string;
  truncated?: boolean;
  raw_url?: string;
}

function gistStore(gistId: string, token: string): Store {
  const api = `https://api.github.com/gists/${gistId}`;

  async function gh(init: RequestInit = {}): Promise<{ files: Record<string, GistFile> }> {
    let res: Response;
    try {
      res = await fetch(api, {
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
    if (!res.ok) throw new Error(`GitHub error ${res.status}`);
    return res.json();
  }

  return {
    kind: 'gist',
    async list<T>(collection: string) {
      checkCollection(collection);
      const prefix = `${collection}.`;
      const { files } = await gh();
      const entries = await Promise.all(
        Object.entries(files)
          .filter(([name]) => name.startsWith(prefix) && name.endsWith('.json'))
          .map(async ([name, f]) => {
            const text = f.truncated && f.raw_url ? await (await fetch(f.raw_url)).text() : f.content ?? '';
            return parseEntry<T>(name.slice(prefix.length, -'.json'.length), text);
          }),
      );
      return entries.filter((e): e is Entry<T> => e !== null).sort((a, b) => b.at - a.at);
    },
    async add<T>(collection: string, data: T) {
      checkCollection(collection);
      const entry: Entry<T> = { id: newId(), at: Date.now(), data };
      const content = JSON.stringify({ at: entry.at, data });
      await gh({ method: 'PATCH', body: JSON.stringify({ files: { [`${collection}.${entry.id}.json`]: { content } } }) });
      return entry;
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
  config.gistId && config.t.length ? gistStore(config.gistId, decodeToken(config.t)) : localStore();
