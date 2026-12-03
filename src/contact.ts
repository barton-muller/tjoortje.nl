// Contact form for the master of ceremonies. No server: submitting opens the guest's mail app with
// the message filled in (mailto:), so nothing is stored in the data repo (which the couple can read).

import './style.css';
import { CEREMONY_MASTER_EMAIL } from './site';

const form = document.querySelector<HTMLFormElement>('#contact-form');
const status = document.querySelector<HTMLElement>('#contact-status');
if (form && status) {
  const field = (n: string) => (form.elements.namedItem(n) as HTMLInputElement | HTMLTextAreaElement).value.trim();
  if (!CEREMONY_MASTER_EMAIL) {
    status.textContent = 'Het e-mailadres van de ceremoniemeester is nog niet ingesteld.';
    form.querySelector<HTMLButtonElement>('button[type="submit"]')!.disabled = true;
  }
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (!CEREMONY_MASTER_EMAIL) return;
    const subject = `Bruiloft Tjeerd & Noortje: bericht van ${field('name')}`;
    const body = `${field('text')}\n\nGroet,\n${field('name')} (${field('email')})`;
    location.href = `mailto:${CEREMONY_MASTER_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    status.textContent = 'Je mailprogramma wordt geopend. Verstuur het bericht daar.';
  });
}
