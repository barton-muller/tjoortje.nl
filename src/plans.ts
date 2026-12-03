// "Snode plannen smeden": a guest forum the couple can't read. Messages are encrypted in the
// browser with a shared secret (see crypto.ts) before they go to the store.

import config from './config.json';
import { checkValue, decryptJson, deriveBits, encryptJson, importKey } from './crypto';
import { createFeed } from './feed';

const MAX_NAME = 40;
const MAX_TEXT = 1000;
const SESSION_KEY = 'tjoortje.forum.secret';

interface Plan {
  name: string;
  text: string;
}

function toPlan(d: unknown): Plan | null {
  const p = d as Partial<Plan> | null;
  if (!p || typeof p.name !== 'string' || typeof p.text !== 'string') return null;
  return { name: p.name.slice(0, MAX_NAME), text: p.text.slice(0, MAX_TEXT) };
}

function render(p: Plan, at: number, saving: boolean) {
  const li = document.createElement('li');
  const who = document.createElement('strong');
  who.textContent = p.name;
  const when = document.createElement('time');
  when.dateTime = new Date(at).toISOString();
  when.textContent = saving
    ? 'wordt opgeslagen…'
    : new Date(at).toLocaleString('nl-NL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const text = document.createElement('p');
  text.textContent = p.text;
  li.append(who, ' ', when, text);
  return li;
}

const status = document.querySelector<HTMLElement>('#plans-status');
const unlockForm = document.querySelector<HTMLFormElement>('#unlock-form');
const board = document.querySelector<HTMLElement>('#plans-board');
const planForm = document.querySelector<HTMLFormElement>('#plan-form');
const list = document.querySelector<HTMLUListElement>('#plans');

if (status && unlockForm && board && planForm && list) start(status, unlockForm, board, planForm, list);

function start(status: HTMLElement, unlockForm: HTMLFormElement, board: HTMLElement, planForm: HTMLFormElement, list: HTMLUListElement) {
  // Without a password check in config.json every typo would create unreadable messages, so the
  // live site stays closed until tools/set_forum_password.py has been run. Local builds (dev, tests) skip this.
  if (import.meta.env.PROD && !import.meta.env.VITE_LOCAL_STORE && !config.forumCheck) {
    status.textContent = 'Het forum gaat binnenkort open.';
    return;
  }

  const secretInput = unlockForm.elements.namedItem('secret') as HTMLInputElement;
  const nameInput = planForm.elements.namedItem('name') as HTMLInputElement;
  const textInput = planForm.elements.namedItem('text') as HTMLTextAreaElement;
  const submit = planForm.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  nameInput.maxLength = MAX_NAME;
  textInput.maxLength = MAX_TEXT;

  async function unlock(secret: string): Promise<boolean> {
    const bits = await deriveBits(secret);
    if (config.forumCheck && (await checkValue(bits)) !== config.forumCheck) return false;
    const key = await importKey(bits);
    const feed = createFeed<Plan>({
      collection: 'plans',
      list,
      status,
      parse: toPlan,
      render,
      encode: (p) => encryptJson(key, p),
      decode: (d) => decryptJson(key, d),
    });
    unlockForm.hidden = true;
    board.hidden = false;
    void feed.load();
    planForm.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const name = nameInput.value.trim();
      const text = textInput.value.trim();
      if (!name || !text) return void (status.textContent = 'Vul je naam en een bericht in.');
      textInput.value = '';
      status.textContent = '';
      submit.disabled = true;
      if (!(await feed.add({ name, text }))) textInput.value = text;
      submit.disabled = false;
    });
    return true;
  }

  const remembered = sessionStorage.getItem(SESSION_KEY);
  const tryUnlock = async (secret: string) => {
    status.textContent = 'Controleren…';
    if (await unlock(secret)) {
      try {
        sessionStorage.setItem(SESSION_KEY, secret);
      } catch {
        // remembering is optional
      }
      return;
    }
    status.textContent = 'Dat wachtwoord klopt niet.';
    unlockForm.hidden = false;
  };

  unlockForm.hidden = false;
  if (!config.forumCheck) status.textContent = 'Testmodus: het wachtwoord wordt niet gecontroleerd.';
  if (remembered) void tryUnlock(remembered);
  unlockForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    void tryUnlock(secretInput.value);
  });
}
