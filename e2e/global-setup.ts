import fs from 'node:fs';
import { request } from '@playwright/test';
import { AUTH_DIR, BASE_URL, storageStatePath, USERS, type Role } from './support/env';

/** Signs in once per role through the BFF and keeps the HttpOnly cookie for the specs. */
export default async function globalSetup(): Promise<void> {
  fs.mkdirSync(AUTH_DIR, { recursive: true });

  for (const role of Object.keys(USERS) as Role[]) {
    const context = await request.newContext({
      baseURL: BASE_URL,
      extraHTTPHeaders: { Origin: BASE_URL },
    });
    const response = await context.post('/api/auth/login', { data: USERS[role] });
    if (!response.ok()) {
      throw new Error(`Could not sign in as ${role}: HTTP ${String(response.status())}`);
    }
    await context.storageState({ path: storageStatePath(role) });
    await context.dispose();
  }
}
