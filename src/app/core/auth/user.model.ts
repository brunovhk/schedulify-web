export type UserRole = 'admin' | 'staff';

export interface User {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;
  readonly created_at: string | null;
  readonly updated_at: string | null;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
}
