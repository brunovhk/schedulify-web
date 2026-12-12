import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { storageStatePath } from './support/env';

test.use({ storageState: storageStatePath('admin') });

const SCREENS: readonly (readonly [string, string])[] = [
  ['dashboard', '/dashboard'],
  ['providers', '/providers'],
  ['provider form', '/providers/new'],
  ['services', '/services'],
  ['service form', '/services/new'],
  ['clients', '/clients'],
  ['client form', '/clients/new'],
  ['appointments', '/appointments'],
  ['new appointment', '/appointments/new'],
  ['client detail', '/clients/1'],
  ['working hours', '/providers/1/schedule'],
];

for (const [name, path] of SCREENS) {
  test(`${name} has no automatically detectable accessibility violations`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForLoadState('networkidle');

    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

    expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  });
}

test('the login page has no violations', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();

  await page.goto('/login');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

  expect(results.violations.map((violation) => violation.id)).toEqual([]);
  await context.close();
});

test.describe('states that open on top of a screen', () => {
  async function expectNoViolations(page: import('@playwright/test').Page): Promise<void> {
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();

    expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
  }

  test('an open row menu', async ({ page }) => {
    await page.goto('/providers');
    await page
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click();
    await expect(page.getByRole('menu')).toBeVisible();

    await expectNoViolations(page);
  });

  test('an open client list in the booking form', async ({ page }) => {
    await page.goto('/appointments/new');
    await page.getByRole('combobox', { name: 'Client' }).click();
    await expect(page.getByRole('listbox')).toBeVisible();

    await expectNoViolations(page);
  });

  test('the cancel confirmation of an appointment', async ({ page }) => {
    await page.goto('/appointments?status=scheduled');
    await page
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click();
    await page.getByRole('menuitem', { name: /^Cancel / }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();

    await expectNoViolations(page);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });

  test('the reschedule page', async ({ page }) => {
    await page.goto('/appointments?status=scheduled');
    await page
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click();
    await page.getByRole('menuitem', { name: /^Reschedule / }).click();
    await expect(page.getByRole('heading', { name: 'Reschedule appointment' })).toBeVisible();

    await expectNoViolations(page);
  });

  test('the open navigation drawer on small screens', async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 1024, 'The drawer only exists below 1024 px.');

    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();

    await expectNoViolations(page);
  });
});

test.describe('keyboard', () => {
  test('the first Tab stop skips the navigation', async ({ page }) => {
    await page.goto('/clients');
    await expect(page.getByRole('heading', { name: 'Clients', level: 1 })).toBeVisible();

    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();

    await page.keyboard.press('Enter');
    await expect(page.locator('main')).toBeFocused();
  });

  test('choosing a page in the navigation moves the focus to its heading', async ({ page }) => {
    await page.goto('/dashboard');
    test.skip((page.viewportSize()?.width ?? 0) < 1024, 'The navigation is a drawer here.');

    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Services' })
      .click();

    await expect(page).toHaveURL(/\/services$/);
    await expect(page.getByRole('heading', { name: 'Services', level: 1 })).toBeFocused();
  });

  test('typing a search keeps the focus in the field', async ({ page }) => {
    await page.goto('/clients');
    const search = page.getByLabel('Search');

    await search.click();
    await search.pressSequentially('zz', { delay: 80 });
    await expect(page).toHaveURL(/search=zz/);

    await expect(search).toBeFocused();
  });
});
