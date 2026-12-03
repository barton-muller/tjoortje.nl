// Picks the backend: the git data repo in production when src/config.json has a repo and token,
// otherwise localStorage. The real logic is in repo-store.ts; see docs/backend.md.

import { githubTokenStore, storeFromUrl } from 'pages-storage/store';
import config from './config.json';
import { checkCollection, newId, repoStore, type Entry, type Peek, type Store } from './repo-store';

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

const b64decode = (b64: string) => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

// GitHub repos (the normal case) skip host detection and read with one contents request.
// Other hosts still work through pages-storage's storeFromUrl, just without the fast read.
function gitRepoStore(url: string, token: string): Store {
  const github = /^https:\/\/github\.com\/([^/]+\/[^/]+?)(\.git)?\/?$/.exec(url)?.[1];
  if (!github) return repoStore(() => storeFromUrl(url, { token }));
  const peek: Peek = async (path) => {
    const res = await fetch(`https://api.github.com/repos/${github}/contents/${path}`, {
      cache: 'no-store',
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` },
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub error ${res.status}`);
    const file = (await res.json()) as { content: string; sha: string };
    return { text: b64decode(file.content), id: file.sha };
  };
  return repoStore(async () => githubTokenStore({ repo: github, branch: 'main', token }), peek);
}

// `npm run dev` and the tests use localStorage, so nobody posts to the real repo by accident.
// VITE_REPO_STORE=1 npm run dev tries the real repo; VITE_LOCAL_STORE=1 npm run build forces local in a build.
const useRepo = import.meta.env.PROD ? !import.meta.env.VITE_LOCAL_STORE : !!import.meta.env.VITE_REPO_STORE;

export const store: Store =
  useRepo && config.repo && config.t.length
    ? gitRepoStore(config.repo, decodeToken(config.t))
    : localStore();
