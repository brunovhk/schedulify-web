import { expect, test } from './support/fixtures';
import { storageStatePath } from './support/env';
import { e2eName, openRowMenu, pickDay, pickFromCombobox, weekdayFromToday } from './support/ui';

test.use({ storageState: storageStatePath('admin') });

const SERVICE = 'Initial Consultation';
const PROVIDER = 'Dr. Olivia Bennett';

// Far enough ahead that the seeded schedule has no appointments on these days. Every test has its
// own day, so none depends on another's bookings, and each makes the client it needs by itself.
const DAYS = {
  booking: weekdayFromToday(40),
  conflict: weekdayFromToday(54),
  reschedule: weekdayFromToday(61),
  rescheduleTo: weekdayFromToday(68),
  cancel: weekdayFromToday(75),
};

test.describe('clients', () => {
  test('registers a client', async ({ page }) => {
    const name = e2eName('Registered');

    await page.goto('/clients/new');
    await page.getByLabel('Name').fill(name);
    await page.getByLabel('Email').fill(`${name.toLowerCase().replaceAll(' ', '.')}@example.test`);
    await page.getByRole('button', { name: 'Save' }).click();

    await expect(page).toHaveURL(/\/clients$/);
    await expect(page.getByText(name).first()).toBeVisible();
  });

  test('starts a booking from the page of a client, with the client already chosen', async ({
    api,
    page,
  }) => {
    const client = await api.createClient('Preselected');

    await page.goto(`/clients/${String(client.id)}`);
    await page.getByRole('link', { name: 'Book appointment' }).click();

    await expect(page.getByRole('heading', { name: 'New appointment' })).toBeVisible();
    await expect(page.getByRole('combobox', { name: 'Client' })).toHaveValue(client.name);
  });
});

test.describe('booking flow', () => {
  test('books a time found through the client search, the calendar and the grouped times', async ({
    api,
    page,
  }) => {
    const client = await api.createClient('Booked');

    await page.goto('/appointments/new');
    await expect(page.getByRole('heading', { name: 'New appointment' })).toBeVisible();

    await pickFromCombobox(page, 'Client', client.name, client.name);
    const service = await page
      .locator('#service_id option', { hasText: SERVICE })
      .getAttribute('value');
    await page.getByLabel('Service').selectOption(service);
    await pickFromCombobox(page, 'Provider', 'Olivia', PROVIDER);
    await pickDay(page, DAYS.booking);

    const times = page.getByRole('group', { name: 'Open times' });
    await expect(times).toBeVisible();
    await expect(times.getByText('Morning')).toBeVisible();
    await times.getByRole('button').first().click();

    const summary = page.getByRole('complementary');
    await expect(summary).toContainText(client.name);
    await expect(summary).toContainText(PROVIDER);

    await page.getByRole('button', { name: 'Book appointment' }).click();
    await expect(page).toHaveURL(/\/appointments$/);
    await expect(page.getByText(`Appointment booked for ${client.name}.`)).toBeVisible();
  });

  test('shows a time that was taken in the meantime and lists the open ones again', async ({
    api,
    page,
  }) => {
    const [first, second] = await Promise.all([
      api.createClient('First'),
      api.createClient('Second'),
    ]);
    const providerId = await api.idOf('providers', PROVIDER);
    const serviceId = await api.idOf('services', SERVICE);
    const [taken] = await api.openTimes(providerId, serviceId, DAYS.conflict);
    if (taken === undefined) {
      throw new Error('The provider has no open time on the chosen day.');
    }

    await page.goto(`/appointments/new?client_id=${String(first.id)}`);
    await expect(page.getByRole('combobox', { name: 'Client' })).toHaveValue(first.name);
    const service = await page
      .locator('#service_id option', { hasText: SERVICE })
      .getAttribute('value');
    await page.getByLabel('Service').selectOption(service);
    await pickFromCombobox(page, 'Provider', 'Olivia', PROVIDER);
    await pickDay(page, DAYS.conflict);

    const times = page.getByRole('group', { name: 'Open times' }).getByRole('button');
    await expect(times.first()).toBeVisible();
    const before = await times.count();
    await times.first().click();

    // Somebody else books that very time while the form is open.
    await api.book(second.id, providerId, serviceId, taken);
    await page.getByRole('button', { name: 'Book appointment' }).click();

    await expect(page.getByRole('alert').first()).toBeVisible();
    await expect(page).toHaveURL(/\/appointments\/new/);
    // A booking also takes the times that overlap it, so the list shrinks by more than one.
    await expect.poll(() => times.count()).toBeLessThan(before);
  });

  test('moves an appointment to another day', async ({ api, page }) => {
    const client = await api.createClient('Moved');
    const providerId = await api.idOf('providers', PROVIDER);
    const serviceId = await api.idOf('services', SERVICE);
    const [startsAt] = await api.openTimes(providerId, serviceId, DAYS.reschedule);
    if (startsAt === undefined) {
      throw new Error('The provider has no open time on the chosen day.');
    }
    await api.book(client.id, providerId, serviceId, startsAt);

    await page.goto(`/appointments?client_id=${String(client.id)}`);
    await openRowMenu(page, `Actions for ${client.name}'s appointment`);
    await page.getByRole('menuitem', { name: `Reschedule ${client.name}'s appointment` }).click();

    await expect(page.getByRole('heading', { name: 'Reschedule appointment' })).toBeVisible();
    await pickDay(page, DAYS.rescheduleTo);
    await page.getByRole('group', { name: 'Open times' }).getByRole('button').first().click();
    await page.getByRole('button', { name: 'Reschedule', exact: true }).click();

    await expect(page.getByText('The appointment was rescheduled.')).toBeVisible();
  });

  test('cancels an appointment after confirming', async ({ api, page }) => {
    const client = await api.createClient('Cancelled');
    const providerId = await api.idOf('providers', PROVIDER);
    const serviceId = await api.idOf('services', SERVICE);
    const [startsAt] = await api.openTimes(providerId, serviceId, DAYS.cancel);
    if (startsAt === undefined) {
      throw new Error('The provider has no open time on the chosen day.');
    }
    await api.book(client.id, providerId, serviceId, startsAt);

    await page.goto(`/appointments?client_id=${String(client.id)}`);
    await openRowMenu(page, `Actions for ${client.name}'s appointment`);
    await page.getByRole('menuitem', { name: `Cancel ${client.name}'s appointment` }).click();

    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Cancel appointment' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByRole('row').last()).toContainText('Cancelled');
  });
});
