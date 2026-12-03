// Congratulations messages. Template for data-backed features: a record type, a validator for
// what comes back (anyone with the token can write anything), and a render that uses textContent.

import { createFeed } from './feed';

const MAX_NAME = 40;
const MAX_TEXT = 500;

interface Wish {
  name: string;
  text: string;
}

function toWish(d: unknown): Wish | null {
  const w = d as Partial<Wish> | null;
  if (!w || typeof w.name !== 'string' || typeof w.text !== 'string') return null;
  return { name: w.name.slice(0, MAX_NAME), text: w.text.slice(0, MAX_TEXT) };
}

function render(w: Wish, at: number, saving: boolean) {
  const li = document.createElement('li');
  const who = document.createElement('strong');
  who.textContent = w.name;
  const when = document.createElement('time');
  when.dateTime = new Date(at).toISOString();
  when.textContent = saving ? 'wordt opgeslagen…' : new Date(at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
  const text = document.createElement('p');
  text.textContent = w.text;
  li.append(who, ' ', when, text);
  return li;
}

const form = document.querySelector<HTMLFormElement>('#wish-form');
const list = document.querySelector<HTMLUListElement>('#wishes');
const status = document.querySelector<HTMLElement>('#wish-status');

if (form && list && status) {
  const nameInput = form.elements.namedItem('name') as HTMLInputElement;
  const textInput = form.elements.namedItem('text') as HTMLTextAreaElement;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  nameInput.maxLength = MAX_NAME;
  textInput.maxLength = MAX_TEXT;

  const feed = createFeed<Wish>({ collection: 'wishes', list, status, parse: toWish, render });
  void feed.load();

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = nameInput.value.trim();
    const text = textInput.value.trim();
    if (!name || !text) return void (status.textContent = 'Vul je naam en een bericht in.');
    textInput.value = '';
    status.textContent = '';
    submit.disabled = true;
    const ok = await feed.add({ name, text });
    if (ok) status.textContent = 'Bedankt voor je bericht!';
    else textInput.value = text;
    submit.disabled = false;
  });
}
