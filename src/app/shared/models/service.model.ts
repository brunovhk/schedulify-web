export interface Service {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly duration_minutes: number;
  readonly price_cents: number;
  /** Formatted with two decimals, for example `90.00`. */
  readonly price: string;
  readonly is_active: boolean;
  readonly created_at: string | null;
  readonly updated_at: string | null;
}

export interface ServiceInput {
  readonly name: string;
  readonly description: string | null;
  readonly duration_minutes: number;
  readonly price_cents: number;
  readonly is_active: boolean;
}
