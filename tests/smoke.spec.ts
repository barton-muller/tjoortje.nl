import { expect, test } from '@playwright/test';

test('loads without errors and without horizontal overflow', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));

  await page.goto('/');
  await page.waitForLoadState('networkidle');
  expect(errors).toEqual([]);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.locator('#pond')).toBeVisible();
});

// Runs against the local (localStorage) backend, since src/config.json is empty in the repo.
test('a congratulations message is posted, shown as text, and survives a reload', async ({ page }) => {
  await page.goto('/');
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
