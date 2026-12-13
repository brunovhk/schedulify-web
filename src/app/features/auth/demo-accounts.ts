export interface DemoAccount {
  readonly role: 'Administrator' | 'Staff';
  readonly email: string;
  readonly password: string;
  readonly summary: string;
}

/**
 * The accounts created by the API's demo seeder. They only hold fictional data and are
 * published in the README; the sign-in page lists them when `environment.demoAccess` is on.
 */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  {
    role: 'Administrator',
    email: 'admin@schedulify.test',
    password: 'password',
    summary: 'Full access, including providers, services and working hours.',
  },
  {
    role: 'Staff',
    email: 'staff@schedulify.test',
    password: 'password',
    summary: 'Browse everything, book appointments and manage clients.',
  },
];
