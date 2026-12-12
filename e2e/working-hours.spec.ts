import { expect, test } from '@playwright/test';
import { storageStatePath } from './support/env';
import { e2eName } from './support/ui';

test.use({ storageState: storageStatePath('admin') });
test.describe.configure({ mode: 'serial' });

test.describe('working hours editor', () => {
  const providerName = e2eName('Provider');

  test('creates a provider to edit', async ({ page }) => {
    await page.goto('/providers/new');
    await page.getByLabel('Name').fill(providerName);
    await page
      .getByLabel('Email')
      .fill(`${providerName.toLowerCase().replaceAll(' ', '.')}@example.test`);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL(/\/providers$/);
  });

  test('turns days on and off, validates the times and saves', async ({ page }) => {
    await page.goto('/providers');
    await page.getByLabel('Search').fill(providerName);
    await page.getByRole('button', { name: `Actions for ${providerName}` }).click();
    await page.getByRole('menuitem', { name: `Working hours of ${providerName}` }).click();
    await expect(page.getByRole('heading', { name: /Working hours/ })).toBeVisible();

    const monday = page.getByRole('switch', { name: 'Monday' });
    await monday.check();
    await expect(page.locator('#day-1-start')).toBeVisible();
    await page.locator('#day-1-start').fill('10:00');
    await page.locator('#day-1-end').fill('09:00');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('#day-1-error')).toBeVisible();

    await page.locator('#day-1-end').fill('17:00');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Working hours were saved.')).toBeVisible();

    await page.reload();
    await expect(page.getByRole('switch', { name: 'Monday' })).toBeChecked();
    await expect(page.locator('#day-1-start')).toHaveValue('10:00');
    await page.getByRole('switch', { name: 'Monday' }).uncheck();
    await expect(page.locator('#day-1-start')).toBeHidden();
  });
});
