import { expect, test } from '@playwright/test';
import { storageStatePath } from './support/env';

test.use({ storageState: storageStatePath('admin') });

const LARGE_SCREEN = 1024;

test.describe('list screens', () => {
  test('finds a provider by name and offers its actions in a menu', async ({ page }) => {
    await page.goto('/providers');
    await page.getByLabel('Search').fill('Olivia');

    const rows = page.getByRole('row').filter({ hasText: 'Olivia Bennett' });
    await expect(rows).toHaveCount(1);
    await expect(page.getByRole('row').filter({ hasText: 'Marcus Reed' })).toHaveCount(0);

    await page.getByRole('button', { name: /Actions for Dr\. Olivia Bennett/ }).click();
    await expect(
      page.getByRole('menuitem', { name: 'Working hours of Dr. Olivia Bennett' }),
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('shows a table on large screens and cards below', async ({ page }) => {
    await page.goto('/services');
    await expect(page.getByRole('row').nth(1)).toBeVisible();

    const headers = page.getByRole('columnheader').first();
    const width = page.viewportSize()?.width ?? 0;

    if (width >= LARGE_SCREEN) {
      await expect(headers).toBeVisible();
    } else {
      await expect(headers).toBeHidden();
    }

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test('filters appointments by status and keeps it in the address', async ({ page }) => {
    await page.goto('/appointments');
    await page.getByLabel('Status').selectOption({ label: 'Confirmed' });

    await expect(page).toHaveURL(/status=confirmed/);
    await expect(page.getByRole('row').nth(1)).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toContainText('Confirmed');

    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect(page).not.toHaveURL(/status=/);
  });

  test('searches clients on the server', async ({ page }) => {
    await page.goto('/clients');
    await page.getByLabel('Search').fill('zzz-nobody');

    await expect(page.getByText('No clients match your search.')).toBeVisible();
  });
});
