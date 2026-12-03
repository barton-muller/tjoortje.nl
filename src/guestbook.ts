// Congratulations messages. First feature on top of the store; also the template for future ones
// (guest list, game high scores, ...): define a record type, validate on read, render with textContent.

import { store, type Entry } from './store';

const COLLECTION = 'wishes';
const MAX_NAME = 40;
const MAX_TEXT = 500;

interface Wish {
  name: string;
  text: string;
}

// Anyone holding the token can write arbitrary files, so never trust what comes back.
function toWish(e: Entry<unknown>): Entry<Wish> | null {
  const d = e.data as Partial<Wish> | null;
  if (!d || typeof d.name !== 'string' || typeof d.text !== 'string') return null;
  return { ...e, data: { name: d.name.slice(0, MAX_NAME), text: d.text.slice(0, MAX_TEXT) } };
}

const form = document.querySelector<HTMLFormElement>('#wish-form');
const list = document.querySelector<HTMLUListElement>('#wishes');
const status = document.querySelector<HTMLElement>('#wish-status');

if (form && list && status) void start(form, list, status);

const CACHE_KEY = 'tjoortje.wishes.cache';

function readCache(): Entry<unknown>[] {
  try {
    const list = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '[]') as Entry<unknown>[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function writeCache(entries: Entry<Wish>[]) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(entries.slice(0, 100)));
  } catch {
    // cache is only a speed-up
  }
}

async function start(form: HTMLFormElement, list: HTMLUListElement, status: HTMLElement) {
  const nameInput = form.elements.namedItem('name') as HTMLInputElement;
  const textInput = form.elements.namedItem('text') as HTMLTextAreaElement;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  nameInput.maxLength = MAX_NAME;
  textInput.maxLength = MAX_TEXT;

  const say = (msg: string) => {
    status.textContent = msg;
  };

  let shown: Entry<Wish>[] = [];
  let pending = 0;
  // Don't let a guest close the tab while a message is still being saved.
  window.addEventListener('beforeunload', (e) => {
    if (pending) e.preventDefault();
  });

  function render(e: Entry<Wish>, saving = false) {
    const li = document.createElement('li');
    const who = document.createElement('strong');
    who.textContent = e.data.name;
    const when = document.createElement('time');
    when.dateTime = new Date(e.at).toISOString();
    when.textContent = saving ? 'wordt opgeslagen…' : new Date(e.at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
    const text = document.createElement('p');
    text.textContent = e.data.text;
    li.append(who, ' ', when, text);
    if (saving) li.classList.add('saving');
    return li;
  }

  function show(entries: Entry<Wish>[]) {
    shown = entries;
    list.replaceChildren(...entries.map((e) => render(e)));
  }

  // Cached copy first (instant), then the real list.
  const cached = readCache().map(toWish).filter((e) => e !== null);
  if (cached.length) show(cached);

  if (store.kind === 'local') say('Testmodus: berichten blijven alleen in deze browser.');
  else if (!cached.length) say('Berichten laden…');
  try {
    const entries = (await store.list<unknown>(COLLECTION)).map(toWish).filter((e) => e !== null);
    // Messages that are still being saved stay at the top.
    const saving = [...list.querySelectorAll('li.saving')];
    show(entries);
    list.prepend(...saving);
    writeCache(entries);
    if (store.kind === 'repo') say(entries.length || saving.length ? '' : 'Wees de eerste!');
  } catch {
    if (!cached.length) say('Berichten laden lukt nu niet. Probeer het later nog eens.');
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = nameInput.value.trim();
    const text = textInput.value.trim();
    if (!name || !text) return say('Vul je naam en een bericht in.');

    // Show the message at once; the commit to the repo takes a second or two.
    const draft: Entry<Wish> = { id: '', at: Date.now(), data: { name, text } };
    const li = render(draft, true);
    list.prepend(li);
    textInput.value = '';
    say('');
    pending++;
    submit.disabled = true;
    try {
      const entry = await store.add<Wish>(COLLECTION, { name, text });
      li.replaceWith(render({ ...entry, data: { name, text } }));
      shown = [entry as Entry<Wish>, ...shown];
      writeCache(shown);
      say('Bedankt voor je bericht!');
    } catch {
      li.remove();
      textInput.value = text;
      say('Versturen is niet gelukt. Je bericht staat er nog, probeer het nog eens.');
    } finally {
      pending--;
      submit.disabled = pending > 0;
    }
  });
}
