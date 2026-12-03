// Menu bar on every sub page, built from the page list in site.ts.

import './style.css';
import { PAGES } from './site';

const nav = document.getElementById('nav');
if (nav) {
  const here = location.pathname.split('/').pop() || 'index.html';
  const links = [{ href: 'index.html', label: 'Home' }, ...PAGES];
  for (const p of links) {
    const a = document.createElement('a');
    a.href = p.href;
    a.textContent = p.label;
    if (p.href === here) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
}
