import { Provider } from './provider.model';
import { Paginated, PaginationMeta } from './pagination.model';
import { Service } from './service.model';

export const testService: Service = {
  id: 7,
  name: 'Physiotherapy Session',
  description: 'Hands-on therapy.',
  duration_minutes: 45,
  price_cents: 9000,
  price: '90.00',
  is_active: true,
  created_at: null,
  updated_at: null,
};

export const testProvider: Provider = {
  id: 3,
  name: 'Marcus Reed',
  email: 'marcus.reed@schedulify.test',
  phone: '+1 (555) 201-1002',
  specialty: 'Physiotherapy',
  is_active: true,
  services: [testService],
  created_at: null,
  updated_at: null,
};

export function pageOf<T>(
  items: readonly T[],
  overrides: Partial<PaginationMeta> = {},
): Paginated<T> {
  return {
    data: items,
    meta: {
      current_page: 1,
      from: items.length === 0 ? null : 1,
      last_page: 1,
      per_page: 15,
      to: items.length === 0 ? null : items.length,
      total: items.length,
      ...overrides,
    },
  };
}
