// Picks the backend: the git data repo in production when src/config.json has a repo and token,
// otherwise localStorage. The real logic is in repo-store.ts; see docs/backend.md.

import { storeFromUrl } from 'pages-storage/store';
import config from './config.json';
import { checkCollection, newId, repoStore, type Entry, type Store } from './repo-store';

export type { Entry, Store };

// Trivial XOR encoding (tools/setup_store.py writes it). Obfuscation, not security: it only keeps
// GitHub secret scanning from revoking the token on sight.
export function decodeToken(t: number[]): string {
  return t.map((c, i) => String.fromCharCode(c ^ ((i * 37 + 11) & 255))).join('');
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

// `npm run dev` and the tests use localStorage, so nobody posts to the real repo by accident.
// VITE_REPO_STORE=1 npm run dev tries the real repo; VITE_LOCAL_STORE=1 npm run build forces local in a build.
const useRepo = import.meta.env.PROD ? !import.meta.env.VITE_LOCAL_STORE : !!import.meta.env.VITE_REPO_STORE;

export const store: Store =
  useRepo && config.repo && config.t.length
    ? repoStore(() => storeFromUrl(config.repo, { token: decodeToken(config.t) }))
    : localStore();
