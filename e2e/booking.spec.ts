import { expect, test } from '@playwright/test';
import { storageStatePath } from './support/env';
import { e2eName, openRowMenu, pickDay, pickFromCombobox, weekdayFromToday } from './support/ui';

test.use({ storageState: storageStatePath('admin') });

// The steps share one client and one appointment, so they run in order.
test.describe.configure({ mode: 'serial' });

const SERVICE = 'Initial Consultation';
const PROVIDER = 'Olivia Bennett';

test.describe('booking flow', () => {
  const clientName = e2eName('Client');
  // Far enough ahead that the seeded schedule has no appointments on these days.
  const firstDay = weekdayFromToday(40);
  const secondDay = weekdayFromToday(47);

  test('registers a client', async ({ page }) => {
    await page.goto('/clients/new');
    await page.getByLabel('Name').fill(clientName);
    await page
      .getByLabel('Email')
      .fill(`${clientName.toLowerCase().replaceAll(' ', '.')}@example.test`);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page.getByText(clientName).first()).toBeVisible();
    await expect(page).toHaveURL(/\/clients$/);
  });

  test('books a time found through the client search, the calendar and the grouped times', async ({
    page,
  }) => {
    await page.goto('/appointments/new');
    await expect(page.getByRole('heading', { name: 'New appointment' })).toBeVisible();

    await pickFromCombobox(page, 'Client', clientName, clientName);
    const service = await page
      .locator('#service_id option', { hasText: SERVICE })
      .getAttribute('value');
    await page.getByLabel('Service').selectOption(service);
    await pickFromCombobox(page, 'Provider', 'Olivia', PROVIDER);
    await pickDay(page, firstDay);

    const times = page.getByRole('group', { name: 'Open times' });
    await expect(times).toBeVisible();
    await expect(times.getByText('Morning')).toBeVisible();
    await times.getByRole('button').first().click();

    const summary = page.getByRole('complementary');
    await expect(summary).toContainText(clientName);
    await expect(summary).toContainText(PROVIDER);

    await page.getByRole('button', { name: 'Book appointment' }).click();
    await expect(page).toHaveURL(/\/appointments$/);
    await expect(page.getByText(`Appointment booked for ${clientName}.`)).toBeVisible();
  });

  test('moves the appointment to another day', async ({ page }) => {
    await page.goto('/appointments');
    await page.getByLabel('Client').fill(clientName);
    await page.getByRole('option', { name: clientName }).first().click();

    await openRowMenu(page, `Actions for ${clientName}'s appointment`);
    await page.getByRole('menuitem', { name: `Reschedule ${clientName}'s appointment` }).click();

    await expect(page.getByRole('heading', { name: 'Reschedule appointment' })).toBeVisible();
    await pickDay(page, secondDay);
    await page.getByRole('group', { name: 'Open times' }).getByRole('button').first().click();
    await page.getByRole('button', { name: 'Reschedule', exact: true }).click();

    await expect(page.getByText('The appointment was rescheduled.')).toBeVisible();
  });

  test('cancels the appointment after confirming', async ({ page }) => {
    await page.goto('/appointments');
    await page.getByLabel('Client').fill(clientName);
    await page.getByRole('option', { name: clientName }).first().click();

    await openRowMenu(page, `Actions for ${clientName}'s appointment`);
    await page.getByRole('menuitem', { name: `Cancel ${clientName}'s appointment` }).click();

    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel appointment' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row').last()).toContainText('Cancelled');
  });
});
