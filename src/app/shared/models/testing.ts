import { Appointment } from './appointment.model';
import { Client } from './client.model';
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

export const testClient: Client = {
  id: 5,
  name: 'Jane Doe',
  email: 'jane.doe@example.com',
  phone: '+1 (555) 010-0100',
  notes: 'Prefers mornings.',
  created_at: null,
  updated_at: null,
};

export const testAppointment: Appointment = {
  id: 12,
  status: 'scheduled',
  status_label: 'Scheduled',
  starts_at: '2030-01-07T09:00:00+00:00',
  ends_at: '2030-01-07T09:45:00+00:00',
  duration_minutes: 45,
  notes: null,
  provider: testProvider,
  service: testService,
  client: testClient,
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
