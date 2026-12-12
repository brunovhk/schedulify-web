import { expect, test, type Page } from '@playwright/test';
import { storageStatePath } from './support/env';

test.use({ storageState: storageStatePath('admin') });

/**
 * The status request is answered by the test, so no appointment of the demo data changes: the
 * point is what the screen does before and after the answer.
 */
async function openFirstScheduled(page: Page) {
  await page.goto('/appointments?status=scheduled');
  const menuButton = page.getByRole('button', { name: /^Actions for .+'s appointment$/ }).first();
  await expect(menuButton).toBeVisible();
  const label = (await menuButton.getAttribute('aria-label')) ?? '';
  const client = label.replace('Actions for ', '').replace("'s appointment", '');

  const row = page.getByRole('row').filter({ hasText: client }).first();

  await menuButton.click();
  return { row, client };
}

test.describe('status changes', () => {
  test('show the new status at once', async ({ page }) => {
    await page.route('**/api/appointments/*/status', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 800));
      await route.fulfill({ status: 200, json: { data: {} } });
    });
    const { row, client } = await openFirstScheduled(page);

    await page.getByRole('menuitem', { name: `Confirm ${client}'s appointment` }).click();

    await expect(row).toContainText('Confirmed', { timeout: 400 });
    await expect(page.getByText(/is now confirmed/)).toBeVisible();
  });

  test('go back to the old status when the API refuses them', async ({ page }) => {
    await page.route('**/api/appointments/*/status', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 600));
      await route.fulfill({
        status: 422,
        json: {
          message: 'An appointment cannot move to that status.',
          code: 'invalid_status_transition',
        },
      });
    });
    const { row, client } = await openFirstScheduled(page);

    await page.getByRole('menuitem', { name: `Confirm ${client}'s appointment` }).click();
    await expect(row).toContainText('Confirmed', { timeout: 400 });

    await expect(page.getByText('An appointment cannot move to that status.')).toBeVisible();
    await expect(page.getByRole('row').filter({ hasText: client }).first()).toContainText(
      'Scheduled',
    );
  });
});
