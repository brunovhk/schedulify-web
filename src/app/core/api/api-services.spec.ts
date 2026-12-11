import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { EMPTY_QUERY, Paginated } from '../../shared/models/pagination.model';
import { ProviderInput } from '../../shared/models/provider.model';
import { ServiceInput } from '../../shared/models/service.model';
import { pageOf, testProvider, testService } from '../../shared/models/testing';
import { ListStore } from './list-store';
import { ProviderService } from './provider.service';
import { ServiceCatalogService } from './service-catalog.service';

describe('API data services', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  describe('ProviderService', () => {
    const providers = (): ProviderService => TestBed.inject(ProviderService);
    const input: ProviderInput = {
      name: 'Ana Lima',
      email: 'ana@schedulify.test',
      phone: null,
      specialty: null,
      is_active: true,
      service_ids: [7],
    };

    it('lists with every filter', () => {
      const page = pageOf([testProvider]);
      let received: Paginated<unknown> | undefined;

      providers()
        .fetch({ page: 2, search: 'ann', isActive: false, relatedId: 7, perPage: 100 })
        .subscribe((result) => (received = result));
      const request = http.expectOne((r) => r.url === '/api/providers');
      request.flush(page);

      expect(
        Object.fromEntries(
          request.request.params.keys().map((key) => [key, request.request.params.get(key)]),
        ),
      ).toEqual({
        page: '2',
        per_page: '100',
        search: 'ann',
        is_active: '0',
        service_id: '7',
      });
      expect(received).toEqual(page);
    });

    it('sends only the page when nothing is filtered', () => {
      providers().fetch(EMPTY_QUERY).subscribe();

      const request = http.expectOne((r) => r.url === '/api/providers');
      expect(request.request.params.keys()).toEqual(['page']);
      request.flush(pageOf([]));
    });

    it('reads, creates, updates and deletes', () => {
      let created: unknown;
      providers().get(3).subscribe();
      http.expectOne('/api/providers/3').flush({ data: testProvider });

      providers()
        .create(input)
        .subscribe((provider) => (created = provider));
      const post = http.expectOne('/api/providers');
      expect(post.request.method).toBe('POST');
      expect(post.request.body).toEqual(input);
      post.flush({ data: testProvider });
      expect(created).toEqual(testProvider);

      providers().update(3, input).subscribe();
      const patch = http.expectOne('/api/providers/3');
      expect(patch.request.method).toBe('PATCH');
      patch.flush({ data: testProvider });

      providers().delete(3).subscribe();
      const remove = http.expectOne('/api/providers/3');
      expect(remove.request.method).toBe('DELETE');
      remove.flush(null, { status: 204, statusText: 'No Content' });
    });

    it('keeps the state of the list screen', () => {
      const service = providers();

      service.list.load(EMPTY_QUERY);
      expect(service.list.status()).toBe('loading');
      http.expectOne((r) => r.url === '/api/providers').flush(pageOf([testProvider]));

      expect(service.list.status()).toBe('loaded');
      expect(service.list.items()).toEqual([testProvider]);
    });
  });

  describe('ServiceCatalogService', () => {
    const catalog = (): ServiceCatalogService => TestBed.inject(ServiceCatalogService);
    const input: ServiceInput = {
      name: 'Reiki',
      description: null,
      duration_minutes: 30,
      price_cents: 5000,
      is_active: true,
    };

    it('filters by provider', () => {
      catalog()
        .fetch({ ...EMPTY_QUERY, relatedId: 3, isActive: true })
        .subscribe();

      const request = http.expectOne((r) => r.url === '/api/services');
      expect(request.request.params.get('provider_id')).toBe('3');
      expect(request.request.params.get('is_active')).toBe('1');
      request.flush(pageOf([testService]));
    });

    it('reads, creates, updates and deletes', () => {
      catalog().get(7).subscribe();
      http.expectOne('/api/services/7').flush({ data: testService });

      catalog().create(input).subscribe();
      const post = http.expectOne('/api/services');
      expect(post.request.body).toEqual(input);
      post.flush({ data: testService });

      catalog().update(7, input).subscribe();
      const patch = http.expectOne('/api/services/7');
      expect(patch.request.method).toBe('PATCH');
      patch.flush({ data: testService });

      catalog().delete(7).subscribe();
      const remove = http.expectOne('/api/services/7');
      expect(remove.request.method).toBe('DELETE');
      remove.flush(null, { status: 204, statusText: 'No Content' });
    });
  });
});

describe('ListStore', () => {
  it('ignores the answer of a request that was replaced', () => {
    const first = new Subject<Paginated<string>>();
    const second = new Subject<Paginated<string>>();
    const answers = [first, second];
    const store = new ListStore<string>(() => answers.shift() ?? first);

    store.load(EMPTY_QUERY);
    store.load({ ...EMPTY_QUERY, page: 2 });
    first.next(pageOf(['old']));
    expect(store.items()).toEqual([]);

    second.next(pageOf(['new'], { current_page: 2 }));
    expect(store.items()).toEqual(['new']);
    expect(store.meta()?.current_page).toBe(2);
  });

  it('reports failures and can be cancelled', () => {
    const answer = new Subject<Paginated<string>>();
    const store = new ListStore<string>(() => answer);

    store.load(EMPTY_QUERY);
    answer.error(new Error('down'));
    expect(store.status()).toBe('error');

    store.load(EMPTY_QUERY);
    store.cancel();
    expect(answer.observed).toBe(false);
  });
});
