import { expect, type Page } from '@playwright/test';
import { E2E_PREFIX } from './env';

/** A name no seeded record has, so the global teardown can find and remove what a spec made. */
export function e2eName(label: string): string {
  return `${E2E_PREFIX} ${label} ${Date.now().toString(36)}`;
}

/** A `YYYY-MM-DD` weekday, at least `minimumDaysAhead` days from today, in UTC. */
export function weekdayFromToday(minimumDaysAhead: number): string {
  const date = new Date(Date.now() + minimumDaysAhead * 86_400_000);

  while (date.getUTCDay() === 0 || date.getUTCDay() === 6) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  return date.toISOString().slice(0, 10);
}

/** Opens the row actions of a record by the menu button's label. */
export async function openRowMenu(page: Page, label: string): Promise<void> {
  await page.getByRole('button', { name: label }).click();
  await expect(page.getByRole('menu')).toBeVisible();
}

/** Picks a day in the booking calendar, moving to its month first. */
export async function pickDay(page: Page, day: string): Promise<void> {
  const button = page.locator(`app-day-picker [data-day="${day}"]`);

  for (let attempt = 0; attempt < 5 && !(await button.isVisible()); attempt += 1) {
    await page.getByRole('button', { name: 'Next month' }).click();
    await button.waitFor({ timeout: 500 }).catch(() => undefined);
  }
  await button.click();
}

/** Types into a combobox and picks the suggestion with the given name. */
export async function pickFromCombobox(page: Page, label: string, term: string, option: string) {
  const field = page.getByRole('combobox', { name: label });

  await field.click();
  await field.fill(term);
  await page.getByRole('option', { name: option }).first().click();
}
