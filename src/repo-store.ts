// The data layer: records in named collections, kept in a git repo through pages-storage
// (github.com/barton-muller/pages-storage). Knows nothing about config or the browser, so it can be
// tested against pages-storage's in-memory store.
//
// A collection is one file, `<collection>.json`:
//   {"v": 1, "items": {"<id>": {"at": <ms>, "updatedAt": <ms>, "data": {...}, "deleted"?: true}}}
// Every write is one commit. syncFiles() merges with whatever others committed meanwhile (records
// by id, newest updatedAt wins) and retries on conflict, so no message is lost. Hand moderation:
// set "deleted": true and bump "updatedAt" (a tombstone, so a merge cannot bring the record back),
// or delete the record and its commit from git.

import { mergeRecords, syncFiles, type SyncBase } from 'pages-storage/merge';
import type { Store as GitStore } from 'pages-storage/store';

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

interface Rec {
  at: number;
  updatedAt: number;
  deleted?: boolean;
  data: unknown;
}
type Recs = Record<string, Rec>;

const COLLECTION = /^[a-z0-9-]+$/;

export function checkCollection(name: string): void {
  if (!COLLECTION.test(name)) throw new Error(`Invalid collection name: ${name}`);
}

export function newId(): string {
  const rand = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('');
  return `${Date.now().toString(36)}-${rand}`;
}

function parse(text: string | undefined): Recs {
  if (!text) return {};
  try {
    const items = (JSON.parse(text) as { items?: unknown }).items;
    if (!items || typeof items !== 'object' || Array.isArray(items)) return {};
    return Object.fromEntries(
      Object.entries(items).filter(([, r]) => r && typeof r.at === 'number' && typeof r.updatedAt === 'number' && r.data !== undefined),
    );
  } catch {
    return {};
  }
}

// Stable order and layout, so commits only show the added record.
function serialize(items: Recs): string {
  const sorted = Object.entries(items).sort(([ia, a], [ib, b]) => a.at - b.at || ia.localeCompare(ib));
  return JSON.stringify({ v: 1, items: Object.fromEntries(sorted) }, null, 2) + '\n';
}

function mergeCollection(_path: string, _base: string | undefined, local: string | undefined, remote: string | undefined): string | null {
  if (local === undefined) return remote ?? null;
  if (remote === undefined || local === remote) return local;
  const merged = serialize(mergeRecords(parse(local), parse(remote)));
  // If the remote already holds everything, keep its exact text: no commit just for reformatting.
  return serialize(parse(remote)) === merged ? remote : merged;
}

// One cheap request for the current file, so a plain read doesn't need the multi-call git sync.
// `id` must be the git blob id of the file (what GitHub's contents API calls `sha`).
export type Peek = (path: string) => Promise<{ text: string; id: string } | null>;

export function repoStore(open: () => Promise<GitStore>, peek?: Peek): Store {
  let git: Promise<GitStore> | undefined;
  const loaded = new Map<string, { items: Recs; base: SyncBase | null }>();
  let queue: Promise<unknown> = Promise.resolve();

  // One operation at a time, so two syncs of the same page never overlap.
  const serial = <R>(job: () => Promise<R>): Promise<R> => {
    const run = queue.then(job);
    queue = run.catch(() => undefined);
    return run;
  };

  // First read of a collection: seed the sync state from a single request when we can.
  async function load(collection: string): Promise<Recs | null> {
    if (!peek || loaded.has(collection)) return null;
    try {
      const path = `${collection}.json`;
      const file = await peek(path);
      const items = parse(file?.text);
      if (!file) return items; // no file yet: nothing to sync, nothing to commit
      loaded.set(collection, { items, base: { files: { [path]: file.text }, ids: { [path]: file.id }, revision: null } });
      return items;
    } catch {
      return null; // fall back to the full sync
    }
  }

  async function sync(collection: string, add?: { id: string; rec: Rec }): Promise<Recs> {
    git ??= open().catch((e) => {
      git = undefined;
      throw e;
    });
    const store = await git;
    const path = `${collection}.json`;
    const state = loaded.get(collection) ?? { items: {}, base: null };
    const items = add ? { ...state.items, [add.id]: add.rec } : state.items;
    // Before the first load there is nothing local to offer; an empty file must not be committed.
    const files = state.base || add ? { [path]: serialize(items) } : {};
    const res = await syncFiles(store, {
      files,
      base: state.base,
      include: (p) => p === path,
      merge: mergeCollection,
      message: add ? `${collection}: add ${add.id}` : `${collection}: sync`,
    });
    const next = { items: parse(res.files[path]), base: res.base };
    loaded.set(collection, next);
    return next.items;
  }

  return {
    kind: 'repo',
    async list<T>(collection: string) {
      checkCollection(collection);
      return serial(async () => {
        const items = (await load(collection)) ?? (await sync(collection));
        return Object.entries(items)
          .filter(([, r]) => !r.deleted)
          .map(([id, r]): Entry<T> => ({ id, at: r.at, data: r.data as T }))
          .sort((a, b) => b.at - a.at);
      });
    },
    async add<T>(collection: string, data: T) {
      checkCollection(collection);
      return serial(async () => {
        const at = Date.now();
        const id = newId();
        await sync(collection, { id, rec: { at, updatedAt: at, data } });
        return { id, at, data };
      });
    },
  };
}
