import { Service } from './service.model';

export interface Provider {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly specialty: string | null;
  readonly is_active: boolean;
  readonly services?: readonly Service[];
  readonly created_at: string | null;
  readonly updated_at: string | null;
}

export interface ProviderInput {
  readonly name: string;
  readonly email: string;
  readonly phone: string | null;
  readonly specialty: string | null;
  readonly is_active: boolean;
  readonly service_ids: readonly number[];
}
