import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './support/env';

test.use({ storageState: storageStatePath('admin') });

/** The number in a stat card, found through its label. */
function stat(page: Page, label: string) {
  return page.locator('app-stat-card').filter({ hasText: label });
}

async function totalOf(page: Page, path: string): Promise<string> {
  await page.goto(path);
  const summary = page.getByRole('navigation', { name: 'Pagination' });
  await expect(summary).toBeVisible();
  const text = (await summary.textContent()) ?? '';
  const match = /of\s+(\d+)/.exec(text);

  return match?.[1] ?? '';
}

test.describe('dashboard', () => {
  test('shows numbers that match the lists they link to', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible();
    await expect(page.locator('app-stat-card[aria-busy="true"]')).toHaveCount(0);

    const clients = (await stat(page, 'Clients').locator('p').nth(0).textContent())?.trim();
    const awaiting = (
      await stat(page, 'Awaiting confirmation').locator('p').nth(0).textContent()
    )?.trim();

    expect(clients).toBe(await totalOf(page, '/clients'));
    expect(awaiting).toBe(await totalOf(page, '/appointments?status=scheduled'));
  });

  test('opens the list a number comes from', async ({ page }) => {
    await page.goto('/dashboard');
    await stat(page, 'Active providers').getByRole('link').click();

    await expect(page).toHaveURL(/\/providers\?is_active=true/);
    await expect(page.getByRole('heading', { name: 'Providers', level: 1 })).toBeFocused();
  });

  test('keeps the page working when one request fails, and retries only that one', async ({
    page,
  }) => {
    await page.route(/\/api\/clients\?.*per_page=1(&|$)/, (route) =>
      route.fulfill({ status: 500, json: { message: 'Server Error' } }),
    );
    await page.goto('/dashboard');

    const clients = stat(page, 'Clients');
    await expect(clients).toContainText('Could not load');
    await expect(stat(page, 'Active services')).not.toContainText('Could not load');
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();

    await page.unroute(/\/api\/clients\?.*per_page=1(&|$)/);
    await clients.getByRole('button', { name: /try loading clients again/i }).click();

    await expect(clients).not.toContainText('Could not load');
    await expect(clients.locator('p').first()).toHaveText(/\d+/);
  });

  test('does not shift the content when the numbers arrive', async ({ page }) => {
    await page.route(/\/api\/appointments\?.*date=/, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.continue();
    });
    await page.goto('/dashboard');

    const panels = page.locator('app-schedule-panel').first();
    await expect(panels).toHaveAttribute('aria-busy', 'true');
    const before = await panels.boundingBox();
    await expect(panels).toHaveAttribute('aria-busy', 'false');
    const after = await panels.boundingBox();

    // The rows come in below the heading; the panel and what is under it stay where they were.
    expect(after?.y).toBe(before?.y);
    expect(after?.x).toBe(before?.x);
  });
});
