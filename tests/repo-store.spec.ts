import { expect, test } from '@playwright/test';
import { memoryStore } from 'pages-storage/store';
import { repoStore } from '../src/repo-store';

// Pure logic against pages-storage's in-memory git store; no browser needed.


const guest = (git = memoryStore()) => ({ git, store: repoStore(async () => git) });
const names = async (s: ReturnType<typeof repoStore>) => (await s.list<{ n: string }>('wishes')).map((e) => e.data.n);

test('listing an empty repo makes no commit', async () => {
  const { git, store } = guest();
  expect(await store.list('wishes')).toEqual([]);
  expect(Object.keys(git.files)).toEqual([]);
});

test('add is one commit; another guest sees it, newest first, unicode intact', async () => {
  const { git, store } = guest();
  await store.add('wishes', { n: 'Zoë ✓' });
  await new Promise((r) => setTimeout(r, 3));
  await store.add('wishes', { n: 'Oma' });
  expect(Object.keys(git.files)).toEqual(['wishes.json']);
  expect(await names(repoStore(async () => git))).toEqual(['Oma', 'Zoë ✓']);
});

test('a guest committing at the worst moment loses nothing', async () => {
  const { git, store } = guest();
  await store.add('wishes', { n: 'a' });
  const other = repoStore(async () => git);
  await other.list('wishes');
  git.beforeCommit = async () => {
    await other.add('wishes', { n: 'b' });
  };
  await store.add('wishes', { n: 'c' });
  expect((await names(repoStore(async () => git))).sort()).toEqual(['a', 'b', 'c']);
});

test('hand moderation: tombstoned records are hidden and not resurrected', async () => {
  const { git, store } = guest();
  const keep = await store.add('wishes', { n: 'keep' });
  const gone = await store.add('wishes', { n: 'gone' });
  const doc = JSON.parse(git.files['wishes.json']);
  doc.items[gone.id] = { ...doc.items[gone.id], deleted: true, updatedAt: Date.now() + 1000 };
  await git.commitElsewhere({ 'wishes.json': JSON.stringify(doc) });
  expect(await names(store)).toEqual(['keep']); // same session still holds the old copy
  await store.add('wishes', { n: 'new' }); // and syncing again does not bring it back
  expect((await names(repoStore(async () => git))).sort()).toEqual(['keep', 'new']);
  expect(keep.id).toBeTruthy();
});

test('garbage in the file does not break reading', async () => {
  const { git, store } = guest();
  await git.commitElsewhere({ 'wishes.json': '{not json' });
  expect(await store.list('wishes')).toEqual([]);
});

test('collection names are validated', async () => {
  const { store } = guest();
  await expect(store.add('../x', {})).rejects.toThrow();
});

test('first read can use one cheap request and still merges correctly on the next write', async () => {
  const { git, store: writer } = guest();
  await writer.add('wishes', { n: 'a' });
  let fetches = 0;
  const realFetch = git.fetch.bind(git);
  git.fetch = async () => (fetches++, realFetch());
  const peek = async (path: string) => (git.files[path] ? { text: git.files[path], id: 'blob-1' } : null);
  const reader = repoStore(async () => git, peek);
  expect(await names(reader)).toEqual(['a']);
  expect(fetches).toBe(0);
  await writer.add('wishes', { n: 'b' }); // someone else writes after our read
  await reader.add('wishes', { n: 'c' });
  expect((await names(repoStore(async () => git))).sort()).toEqual(['a', 'b', 'c']);
});

test('a missing file via peek is an empty list and makes no commit', async () => {
  const git = memoryStore();
  const reader = repoStore(async () => git, async () => null);
  expect(await reader.list('wishes')).toEqual([]);
  expect(Object.keys(git.files)).toEqual([]);
});
