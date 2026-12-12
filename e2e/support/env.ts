import path from 'node:path';

export const BASE_URL = process.env['E2E_BASE_URL'] ?? 'http://localhost:4200';

/** Every record created by the suite is named with this prefix so it can be found and removed. */
export const E2E_PREFIX = 'E2E';

/** Folder of the API repository, whose Docker Compose project owns the database. */
export const API_DIR = process.env['API_DIR'] ?? path.resolve(__dirname, '../../../schedulify-api');

export const AUTH_DIR = path.resolve(__dirname, '../.auth');

export const USERS = {
  admin: { email: 'admin@schedulify.test', password: 'password' },
  staff: { email: 'staff@schedulify.test', password: 'password' },
} as const;

export type Role = keyof typeof USERS;

export const storageStatePath = (role: Role): string => path.join(AUTH_DIR, `${role}.json`);
