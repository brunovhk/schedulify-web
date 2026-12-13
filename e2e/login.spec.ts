import { expect, test } from '@playwright/test';
import { USERS } from './support/env';

test.use({ storageState: { cookies: [], origins: [] } });

test.describe('sign in', () => {
  test('sends visitors to the login page and back to where they were going', async ({ page }) => {
    await page.goto('/clients');
    await expect(page).toHaveURL(/\/login/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    await page.getByLabel('Email').fill(USERS.admin.email);
    await page.getByLabel('Password').fill(USERS.admin.password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Clients', level: 1 })).toBeVisible();
  });

  test('explains a wrong password and stays on the page', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(USERS.admin.email);
    await page.getByLabel('Password').fill('not-the-password');
    await page.getByRole('button', { name: 'Sign in' }).click();

    // The API reports wrong credentials as an error on the email field.
    await expect(page.locator('#email-error')).not.toBeEmpty();
    await expect(page).toHaveURL(/\/login/);
  });

  test('asks for both fields before sending anything', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByText('This field is required.').first()).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test('lists the demo accounts and signs in with one of them', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Try the demo' })).toBeVisible();
    await expect(page.getByText(USERS.admin.email)).toBeVisible();

    await page.getByRole('button', { name: 'Fill in the staff account' }).click();
    await expect(page.getByLabel('Email')).toHaveValue(USERS.staff.email);
    await expect(page.getByLabel('Password')).toHaveValue(USERS.staff.password);

    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('signs out from the account menu', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(USERS.staff.email);
    await page.getByLabel('Password').fill(USERS.staff.password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    await page.getByRole('button', { name: 'Account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();

    await expect(page).toHaveURL(/\/login/);
  });
});
