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

async function start(form: HTMLFormElement, list: HTMLUListElement, status: HTMLElement) {
  const nameInput = form.elements.namedItem('name') as HTMLInputElement;
  const textInput = form.elements.namedItem('text') as HTMLTextAreaElement;
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  nameInput.maxLength = MAX_NAME;
  textInput.maxLength = MAX_TEXT;

  const say = (msg: string) => {
    status.textContent = msg;
  };

  function render(e: Entry<Wish>) {
    const li = document.createElement('li');
    const who = document.createElement('strong');
    who.textContent = e.data.name;
    const when = document.createElement('time');
    when.dateTime = new Date(e.at).toISOString();
    when.textContent = new Date(e.at).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long' });
    const text = document.createElement('p');
    text.textContent = e.data.text;
    li.append(who, ' ', when, text);
    return li;
  }

  if (store.kind === 'local') say('Testmodus: berichten blijven alleen in deze browser.');
  else say('Berichten laden…');
  try {
    const entries = (await store.list<unknown>(COLLECTION)).map(toWish).filter((e) => e !== null);
    list.replaceChildren(...entries.map(render));
    if (store.kind === 'repo') say(entries.length ? '' : 'Wees de eerste!');
  } catch {
    say('Berichten laden lukt nu niet. Probeer het later nog eens.');
  }

  form.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const name = nameInput.value.trim();
    const text = textInput.value.trim();
    if (!name || !text) return say('Vul je naam en een bericht in.');
    submit.disabled = true;
    say('Versturen…');
    try {
      const entry = await store.add<Wish>(COLLECTION, { name, text });
      list.prepend(render(entry));
      textInput.value = '';
      say('Bedankt voor je bericht!');
    } catch {
      say('Versturen is niet gelukt. Probeer het nog eens.');
    } finally {
      submit.disabled = false;
    }
  });
}
