import './style.css';
import { DIET_FORM_URL } from './site';

const link = document.querySelector<HTMLAnchorElement>('#diet-link');
const status = document.querySelector<HTMLElement>('#diet-status');
if (link && status) {
  if (DIET_FORM_URL) {
    link.href = DIET_FORM_URL;
    link.rel = 'noopener';
  } else {
    link.setAttribute('aria-disabled', 'true');
    link.addEventListener('click', (e) => e.preventDefault());
    status.textContent = 'Het formulier volgt binnenkort.';
  }
}
