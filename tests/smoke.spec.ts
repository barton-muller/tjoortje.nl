import { expect, test } from '@playwright/test';

const PAGES = ['index', 'plannen', 'smoelenboekje', 'cadeaus', 'dieetwensen', 'contact', 'verzoeknummers', 'felicitaties'];

for (const name of PAGES) {
  test(`${name}: loads without errors and without horizontal overflow`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

    const res = await page.goto(name === 'index' ? '/' : `/${name}.html`);
    expect(res?.ok()).toBe(true);
    await page.waitForLoadState('networkidle');
    expect(errors).toEqual([]);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator(name === 'index' ? '#scene' : '#pond')).toBeVisible();
  });
}

test('home: menu links to every page; musicians react to clicks and the duet starts without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.locator('#menu a')).toHaveCount(PAGES.length - 1);
  for (const a of await page.locator('#menu a').all()) {
    const href = await a.getAttribute('href');
    expect(PAGES).toContain(href!.replace('.html', ''));
  }
  await page.click('#noortje');
  await page.click('#tjeerd'); // within a second: duet
  await page.waitForTimeout(300);
  expect(errors).toEqual([]);
});

test('every sub page has the menu with the current page marked', async ({ page }) => {
  await page.goto('/cadeaus.html');
  await expect(page.locator('#nav a')).toHaveCount(PAGES.length);
  await expect(page.locator('#nav a[aria-current="page"]')).toHaveText('Cadeaus');
});

// Runs against the local (localStorage) backend: the test build sets VITE_LOCAL_STORE.
test('a congratulations message is posted, shown as text, and survives a reload', async ({ page }) => {
  await page.goto('/felicitaties.html');
  await page.fill('input[name=name]', 'Test <b>Gast</b>');
  await page.fill('textarea[name=text]', 'Gefeliciteerd! <img src=x onerror=alert(1)>');
  await page.click('button[type=submit]');

  const item = page.locator('#wishes li').first();
  await expect(item).toContainText('Test <b>Gast</b>');
  await expect(item).toContainText('<img src=x onerror=alert(1)>');
  await expect(item.locator('b, img')).toHaveCount(0);

  await page.reload();
  await expect(page.locator('#wishes li')).toHaveCount(1);
});

test('forum: wrong secret is unreadable, right secret shows only its own messages', async ({ page, context }) => {
  await page.goto('/plannen.html');
  await page.fill('input[name=secret]', 'geheim wachtwoord');
  await page.click('#unlock-form button');
  await expect(page.locator('#plan-form')).toBeVisible();
  await page.fill('#plan-form input[name=name]', 'Oom Piet');
  await page.fill('#plan-form textarea', 'Ik regel de taart <script>1</script>');
  await page.click('#plan-form button');
  await expect(page.locator('#plans li').first()).toContainText('Ik regel de taart');

  const stored = await page.evaluate(() => localStorage.getItem('tjoortje.plans') ?? '');
  expect(stored).not.toContain('taart');
  expect(stored).not.toContain('Oom Piet');

  const other = await context.newPage(); // same storage, another secret: messages are skipped
  await other.goto('/plannen.html');
  await other.fill('input[name=secret]', 'verkeerd');
  await other.click('#unlock-form button');
  await expect(other.locator('#plan-form')).toBeVisible();
  await expect(other.locator('#plans li')).toHaveCount(0);
});

test('song requests: manual request stays on the page; the same song is not added twice', async ({ page }) => {
  await page.goto('/verzoeknummers.html');
  await page.click('summary');
  await page.fill('#song-manual input[name=title]', 'Dancing Queen');
  await page.fill('#song-manual input[name=artist]', 'ABBA');
  await page.click('#song-manual button');
  await expect(page.locator('#songs li')).toHaveCount(1);
  await page.fill('#song-manual input[name=title]', 'dancing queen');
  await page.fill('#song-manual input[name=artist]', 'abba');
  await page.click('#song-manual button');
  await expect(page.locator('#songs li')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('#songs li')).toContainText('Dancing Queen');
});
