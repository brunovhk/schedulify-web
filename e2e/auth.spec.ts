import { request, type APIRequestContext } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { BASE_URL, storageStatePath, USERS } from './support/env';
import { e2eName } from './support/ui';

const TOKEN_COOKIE = 'schedulify_token';

/** A session cookie for the BFF, taken from a role's saved sign-in. */
async function sessionOf(
  role: 'admin' | 'staff',
  origin: string | null,
): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: BASE_URL,
    storageState: storageStatePath(role),
    ...(origin === null ? {} : { extraHTTPHeaders: { Origin: origin } }),
  });
}

test.describe('the session cookie', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('is HttpOnly and SameSite=Strict, and no token reaches the page', async ({
    page,
    context,
  }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill(USERS.staff.email);
    await page.getByLabel('Password').fill(USERS.staff.password);
    const signedIn = page.waitForResponse('**/api/auth/login');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

    // The BFF answers with the user only; the token stays in the cookie.
    const body = JSON.stringify(await (await signedIn).json());
    expect(body).toContain(USERS.staff.email);
    expect(body.toLowerCase()).not.toContain('token');

    const cookie = (await context.cookies()).find((item) => item.name === TOKEN_COOKIE);
    expect(cookie).toBeDefined();
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(cookie?.path).toBe('/api');

    // Nothing the page's own JavaScript can read holds the token.
    const readable = await page.evaluate(() => {
      const entriesOf = (storage: Storage): [string, string | null][] =>
        Array.from({ length: storage.length }, (_, index) => {
          const key = storage.key(index) ?? '';
          return [key, storage.getItem(key)];
        });

      return {
        cookie: document.cookie,
        local: JSON.stringify(entriesOf(localStorage)),
        session: JSON.stringify(entriesOf(sessionStorage)),
      };
    });
    expect(readable.cookie).not.toContain(TOKEN_COOKIE);
    for (const stored of [readable.local, readable.session]) {
      expect(stored.toLowerCase()).not.toContain('token');
      expect(stored).not.toMatch(/\d+\|[A-Za-z0-9]{20,}/);
    }
  });
});

test.describe('an expired session', () => {
  test.use({ storageState: storageStatePath('admin') });

  test('sends the user to sign in again and back to where they were', async ({ page, context }) => {
    await page.goto('/clients');
    await expect(page.getByRole('heading', { name: 'Clients', level: 1 })).toBeVisible();

    // The token stops working while the page is open, as when it is revoked or expires.
    await context.clearCookies();
    await page.getByLabel('Search').fill('anna');

    await expect(page).toHaveURL(/\/login\?returnUrl=/);
    await page.getByLabel('Email').fill(USERS.admin.email);
    await page.getByLabel('Password').fill(USERS.admin.password);
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page.getByRole('heading', { name: 'Clients', level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/clients\?search=anna$/);
  });
});

test.describe('the BFF origin check', () => {
  test('refuses a write from another origin or without one, and changes nothing', async ({
    api,
  }) => {
    const name = e2eName('Forged');
    const attempts: (string | null)[] = ['http://evil.example', 'null', null];

    for (const origin of attempts) {
      const context = await sessionOf('admin', origin);
      const response = await context.post('/api/clients', {
        data: { name, email: `${name.toLowerCase().replaceAll(' ', '.')}@example.test` },
      });

      expect(response.status(), `origin ${String(origin)}`).toBe(403);
      await context.dispose();
    }

    const reader = await sessionOf('admin', null);
    const found = await reader.get('/api/clients', { params: { search: name } });
    expect(((await found.json()) as { data: unknown[] }).data).toHaveLength(0);
    await reader.dispose();

    // The same request from the application's own origin goes through.
    const client = await api.createClient('Allowed');
    expect(client.id).toBeGreaterThan(0);
  });
});

test.describe('staff accounts', () => {
  test.use({ storageState: storageStatePath('staff') });

  test('see no management actions on the lists', async ({ page }) => {
    await page.goto('/providers');
    await expect(page.getByRole('heading', { name: 'Providers', level: 1 })).toBeVisible();
    await expect(page.getByRole('row').nth(1)).toBeVisible();

    await expect(page.getByRole('link', { name: 'New provider' })).toHaveCount(0);

    // The row menu stays for what everyone may do, but offers neither edit nor delete.
    await page
      .getByRole('button', { name: /^Actions for / })
      .first()
      .click();
    await expect(page.getByRole('menu')).toBeVisible();
    await expect(page.getByRole('menuitem', { name: /^(Edit|Delete)/ })).toHaveCount(0);
  });

  test('are sent away from a form that only administrators can use', async ({ page }) => {
    await page.goto('/providers/new');

    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText('Only administrators can do that.')).toBeVisible();
  });

  test('are refused by the API when they try to write anyway', async () => {
    const context = await sessionOf('staff', BASE_URL);
    const response = await context.post('/api/providers', {
      data: { name: e2eName('Forbidden'), specialty: 'None', email: 'x@example.test' },
    });

    expect(response.status()).toBe(403);
    await context.dispose();
  });
});
