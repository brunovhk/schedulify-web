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
