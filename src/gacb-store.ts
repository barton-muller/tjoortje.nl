// A pages-storage Store backed by git-as-backend-central (gacb) instead of a token shipped in the page.
// Config holds a share id and secret for a Mode 1 ("open") share on tjoortje-storage, not a real GitHub
// token — gacb holds the real token and proxies read/write within the permission it was given. See
// docs/backend.md and the gacb design doc (appdev/projects/gacb-design.md) for why.

import { Conflict } from 'pages-storage/store';

export interface GacbConfig {
  endpoint: string;
  shareId: string;
  secret: string;
}

async function call<T>(endpoint: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`${endpoint}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (data.error === 'conflict') throw new Conflict();
    throw new Error(`gacb ${path} failed: ${data.error ?? res.status}`);
  }
  return data;
}

// The store contract (see pages-storage/store): fetch() -> { revision, files: { path: id } },
// read(id) -> text, commit(expected, changes, message) -> revision, throwing Conflict if stale.
export function gacbGitStore({ endpoint, shareId, secret }: GacbConfig) {
  let sessionToken: Promise<string> | undefined;
  // id -> path from the most recent fetch(), since gacb's readFiles op takes paths, not content ids.
  let pathById = new Map<string, string>();

  async function join(): Promise<string> {
    const { sessionToken: token } = await call<{ sessionToken: string }>(endpoint, `/shares/${shareId}/join`, { secret });
    return token;
  }

  async function proxy<T>(op: string, opArgs?: unknown): Promise<T> {
    sessionToken ??= join();
    let token = await sessionToken;
    try {
      return await call<T>(endpoint, `/shares/${shareId}/proxy`, { sessionToken: token, secret, op, opArgs });
    } catch (e) {
      if (e instanceof Error && e.message.includes('unauthorized')) {
        sessionToken = join();
        token = await sessionToken;
        return call<T>(endpoint, `/shares/${shareId}/proxy`, { sessionToken: token, secret, op, opArgs });
      }
      throw e;
    }
  }

  return {
    host: 'gacb',
    capabilities: { createOnEmpty: true, concurrency: 'branch' as const },
    async repoInfo() {
      return { defaultBranch: 'main', canWrite: true };
    },
    async ensureBranch() {
      return false; // gacb proxies to an existing repo/branch the owner already set up
    },
    async fetch() {
      const snap = await proxy<{ revision: string | null; files: Record<string, string> }>('read');
      pathById = new Map(Object.entries(snap.files).map(([path, id]) => [id, path]));
      return snap;
    },
    async read(id: string) {
      const path = pathById.get(id);
      if (!path) throw new Error(`gacb read: unknown content id ${id}`);
      const { files } = await proxy<{ files: Record<string, string> }>('readFiles', { paths: [path] });
      const text = files[path];
      if (text === undefined) throw new Error(`gacb read: ${path} no longer exists`);
      return text;
    },
    async commit(expected: string | null, changes: Record<string, string | null>, message?: string) {
      return proxy<string>('write', { changes, message, expectedRevision: expected });
    },
  };
}
