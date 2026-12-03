// Single source for the page list (menu on every page, buttons on the home page) and the settings
// that still have to be filled in by hand.

export interface Page {
  href: string;
  label: string;
}

export const PAGES: Page[] = [
  { href: 'plannen.html', label: 'Snode plannen smeden' },
  { href: 'smoelenboekje.html', label: 'Smoelenboekje' },
  { href: 'cadeaus.html', label: 'Cadeaus' },
  { href: 'dieetwensen.html', label: 'Dieetwensen' },
  { href: 'contact.html', label: 'Ceremoniemeester' },
  { href: 'verzoeknummers.html', label: 'Verzoeknummers' },
  { href: 'felicitaties.html', label: 'Felicitaties' },
];

// Link to the Google Form for dietary requirements. Empty: the page says the link follows.
export const DIET_FORM_URL = '';

// E-mail address of the master of ceremonies (contact form opens the guest's mail app with it).
export const CEREMONY_MASTER_EMAIL = '';
