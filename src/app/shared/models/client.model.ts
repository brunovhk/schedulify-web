export interface Client {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly notes: string | null;
  readonly created_at: string | null;
  readonly updated_at: string | null;
}

export interface ClientInput {
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly notes: string | null;
}
