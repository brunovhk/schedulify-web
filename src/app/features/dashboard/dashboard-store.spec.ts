import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { dayFromToday } from '../../shared/formatters';
import { Appointment } from '../../shared/models/appointment.model';
import { pageOf, testAppointment } from '../../shared/models/testing';
import { DashboardStore } from './dashboard-store';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideHttpClient(), provideHttpClientTesting(), DashboardStore],
  });

  return { store: TestBed.inject(DashboardStore), http: TestBed.inject(HttpTestingController) };
}

const withStatus = (id: number, status: Appointment['status']): Appointment => ({
  ...testAppointment,
  id,
  status,
  status_label: status,
});

describe('DashboardStore', () => {
  it('asks for each block with the filters that give its number', () => {
    const { store, http } = setup();

    store.loadAll();

    const queries = http
      .match(() => true)
      .map((request) => [request.request.url, request.request.params.toString()]);
    expect(queries).toEqual(
      expect.arrayContaining([
        ['/api/appointments', `page=1&per_page=100&date=${dayFromToday()}`],
        ['/api/appointments', `page=1&per_page=100&date=${dayFromToday(1)}`],
        ['/api/appointments', 'page=1&per_page=1&status=scheduled'],
        ['/api/providers', 'page=1&per_page=1&is_active=1'],
        ['/api/services', 'page=1&per_page=1&is_active=1'],
        ['/api/clients', 'page=1&per_page=1'],
      ]),
    );
    expect(queries).toHaveLength(6);
    expect(store.today().status).toBe('loading');
  });

  it('turns the totals of the answers into the numbers of the cards', () => {
    const { store, http } = setup();

    store.loadAll();
    http
      .expectOne((r) => r.params.get('date') === dayFromToday())
      .flush(
        pageOf([
          withStatus(1, 'completed'),
          withStatus(2, 'confirmed'),
          withStatus(3, 'cancelled'),
        ]),
      );
    http
      .expectOne((r) => r.params.get('date') === dayFromToday(1))
      .flush(pageOf([withStatus(4, 'scheduled')]));
    http.expectOne((r) => r.params.get('status') === 'scheduled').flush(pageOf([], { total: 24 }));
    http.expectOne((r) => r.url === '/api/providers').flush(pageOf([], { total: 5 }));
    http.expectOne((r) => r.url === '/api/services').flush(pageOf([], { total: 6 }));
    http.expectOne((r) => r.url === '/api/clients').flush(pageOf([], { total: 30 }));

    expect(store.awaiting().value).toBe(24);
    expect(store.providers().value).toBe(5);
    expect(store.serviceCount().value).toBe(6);
    expect(store.clients().value).toBe(30);
    expect(store.today().value?.appointments).toHaveLength(3);
    expect(store.tomorrow().value?.total).toBe(1);
    // A cancelled appointment gives its time back, so it does not count for today.
    expect(store.todayActive()).toBe(2);
    expect(store.todayByStatus()).toEqual({ completed: 1, confirmed: 1, cancelled: 1 });
  });

  it('counts a busy day by the API total when it has more than one page', () => {
    const { store, http } = setup();

    store.load('today');
    http
      .expectOne('/api/appointments?page=1&per_page=100&date=' + dayFromToday())
      .flush(pageOf([withStatus(1, 'confirmed')], { total: 130 }));

    expect(store.todayActive()).toBe(130);
    expect(store.today().value?.appointments).toHaveLength(1);
  });

  it('keeps the other blocks working when one request fails, and can retry it', () => {
    const { store, http } = setup();

    store.loadAll();
    http
      .expectOne((r) => r.url === '/api/clients')
      .flush(null, { status: 500, statusText: 'Server Error' });
    http.expectOne((r) => r.url === '/api/providers').flush(pageOf([], { total: 5 }));
    http
      .match(() => true)
      .forEach((request) => {
        request.flush(pageOf([]));
      });

    expect(store.clients()).toEqual({ status: 'error', value: null });
    expect(store.providers()).toEqual({ status: 'loaded', value: 5 });
    expect(store.today().status).toBe('loaded');

    store.load('clients');
    expect(store.clients().status).toBe('loading');
    http.expectOne((r) => r.url === '/api/clients').flush(pageOf([], { total: 30 }));
    expect(store.clients()).toEqual({ status: 'loaded', value: 30 });
  });

  it('cancels a request that is still running when the same block is loaded again', () => {
    const { store, http } = setup();

    store.load('clients');
    const first = http.expectOne((r) => r.url === '/api/clients');
    store.load('clients');

    expect(first.cancelled).toBe(true);
    http.expectOne((r) => r.url === '/api/clients').flush(pageOf([], { total: 7 }));
    expect(store.clients().value).toBe(7);
  });

  it('cancels everything when the page goes away', () => {
    const { store, http } = setup();

    store.loadAll();
    const pending = http.match(() => true);
    TestBed.resetTestingModule();

    expect(pending.every((request) => request.cancelled)).toBe(true);
    expect(store).toBeTruthy();
  });
});
