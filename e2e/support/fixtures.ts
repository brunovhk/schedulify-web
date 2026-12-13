import { test as base, expect, type APIRequestContext } from '@playwright/test';
import { BASE_URL, storageStatePath } from './env';
import { e2eName } from './ui';

interface Resource {
  readonly id: number;
  readonly name: string;
}

interface Slot {
  readonly starts_at: string;
}

/** A client made for one test, named so the global teardown can remove it. */
export interface TestClient extends Resource {
  readonly email: string;
}

export interface TestAppointment {
  readonly id: number;
  readonly startsAt: string;
}

/**
 * Talks to the real API through the BFF as the administrator, from the same origin as the
 * application, so specs can prepare their own data instead of relying on each other's.
 */
export class Api {
  constructor(private readonly context: APIRequestContext) {}

  async createClient(label: string): Promise<TestClient> {
    const name = e2eName(label);
    const email = `${name.toLowerCase().replaceAll(' ', '.')}@example.test`;
    const response = await this.context.post('/api/clients', { data: { name, email } });

    expect(response.ok(), `create client: HTTP ${String(response.status())}`).toBe(true);
    const { data } = (await response.json()) as { data: { id: number } };

    return { id: data.id, name, email };
  }

  /** The id of a seeded provider or service, found by its exact name. */
  async idOf(collection: 'providers' | 'services', name: string): Promise<number> {
    const response = await this.context.get(`/api/${collection}`, {
      params: { search: name, per_page: 100 },
    });
    const { data } = (await response.json()) as { data: Resource[] };
    const match = data.find((item) => item.name === name);

    if (match === undefined) {
      throw new Error(`No ${collection} named "${name}" in the API's seed data.`);
    }

    return match.id;
  }

  /** The open times of a provider for a service on a day, earliest first. */
  async openTimes(providerId: number, serviceId: number, day: string): Promise<string[]> {
    const response = await this.context.get(`/api/providers/${String(providerId)}/availability`, {
      params: { date: day, service_id: serviceId },
    });
    const { data } = (await response.json()) as { data: { slots: Slot[] } };

    return data.slots.map((slot) => slot.starts_at);
  }

  async book(
    clientId: number,
    providerId: number,
    serviceId: number,
    startsAt: string,
  ): Promise<TestAppointment> {
    const response = await this.context.post('/api/appointments', {
      data: {
        client_id: clientId,
        provider_id: providerId,
        service_id: serviceId,
        starts_at: startsAt,
        notes: null,
      },
    });

    expect(response.ok(), `book appointment: HTTP ${String(response.status())}`).toBe(true);
    const { data } = (await response.json()) as { data: { id: number } };

    return { id: data.id, startsAt };
  }
}

/**
 * `api` is the administrator's API client. Everything it creates carries the `E2E` prefix and is
 * removed by the global teardown, so specs need no cleanup of their own.
 */
export const test = base.extend<{ api: Api }>({
  api: async ({ playwright }, use) => {
    const context = await playwright.request.newContext({
      baseURL: BASE_URL,
      storageState: storageStatePath('admin'),
      extraHTTPHeaders: { Origin: BASE_URL },
    });

    await use(new Api(context));
    await context.dispose();
  },
});

export { expect };
