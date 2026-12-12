import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { pageOf, testProvider, testService } from '../../shared/models/testing';
import {
  buttonLabelled,
  closeMenu,
  find,
  findInput,
  findSelect,
  menuItem,
  menuItems,
  openMenu,
  routedElement,
  textOf,
  typeInto,
} from '../../shared/testing/dom';
import { ProviderFormPage } from './provider-form-page';
import { ProviderListPage } from './provider-list-page';

const isAdmin = signal(true);
const inactiveService = { ...testService, id: 8, name: 'Cupping Therapy', is_active: false };

function setup(
  listRoute: Route = { path: 'providers', component: ProviderListPage },
): HttpTestingController {
  isAdmin.set(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        listRoute,
        { path: 'providers/new', component: ProviderFormPage },
        { path: 'providers/:id/edit', component: ProviderFormPage },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { isAdmin } },
    ],
  });

  return TestBed.inject(HttpTestingController);
}

function messages(): string[] {
  return TestBed.inject(NotificationService)
    .toasts()
    .map((toast) => toast.message);
}

describe('ProviderListPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  beforeEach(() => {
    http = setup();
  });

  afterEach(() => {
    http.verify();
  });

  async function open(url = '/providers'): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    element = routedElement(harness);
  }

  const listRequest = (): TestRequest => http.expectOne((r) => r.url === '/api/providers');

  async function show(items = [testProvider], meta = {}): Promise<void> {
    listRequest().flush(pageOf(items, meta));
    harness.detectChanges();
    await harness.fixture.whenStable();
  }

  it('shows a skeleton while loading and then the providers', async () => {
    await open();
    expect(element.querySelector('[data-skeleton-row]')).not.toBeNull();
    expect(element.querySelector('section')?.getAttribute('aria-busy')).toBe('true');

    await show();

    expect(element.querySelector('[data-skeleton-row]')).toBeNull();
    expect(textOf(element, 'tbody tr')).toContain('Marcus Reed');
    expect(textOf(element, 'tbody tr')).toContain('marcus.reed@schedulify.test');
    expect(textOf(element, 'tbody tr')).toContain('Physiotherapy Session');
    expect(textOf(element, 'tbody tr')).toContain('Active');
    expect(textOf(element, 'app-pagination')).toContain('Showing 1–1 of 1');
  });

  it('offers management actions to administrators only', async () => {
    await open();
    await show();
    expect(find(element, 'a[href="/providers/new"]')).toBeTruthy();
    await openMenu(element, 'Actions for Marcus Reed', () => harness.fixture.whenStable());
    expect(menuItems()).toEqual([
      'Working hours of Marcus Reed',
      'Edit Marcus Reed',
      'Delete Marcus Reed',
    ]);
    expect(menuItem('Edit Marcus Reed').getAttribute('href')).toBe('/providers/3/edit');

    await closeMenu(() => harness.fixture.whenStable());
    isAdmin.set(false);
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(element.querySelector('a[href="/providers/new"]')).toBeNull();
    await openMenu(element, 'Actions for Marcus Reed', () => harness.fixture.whenStable());
    // Reading the working hours is open to everyone.
    expect(menuItems()).toEqual(['Working hours of Marcus Reed']);
    expect(menuItem('Working hours of Marcus Reed').getAttribute('href')).toBe(
      '/providers/3/schedule',
    );
  });

  it('explains an empty list, with and without filters', async () => {
    await open();
    await show([]);
    expect(textOf(element, 'section')).toContain('There are no providers yet.');

    await harness.navigateByUrl('/providers?search=zzz');
    await show([]);
    expect(textOf(element, 'section')).toContain('No providers match your filters.');
  });

  it('offers a retry when loading fails', async () => {
    await open();
    listRequest().flush(null, { status: 500, statusText: 'Server Error' });
    harness.detectChanges();
    expect(textOf(element, 'section')).toContain('The providers could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    await show();

    expect(textOf(element, 'tbody')).toContain('Marcus Reed');
  });

  it('takes the query from the URL', async () => {
    await open('/providers?page=2&search=ann&is_active=true');

    const { params } = listRequest().request;
    expect([params.get('page'), params.get('search'), params.get('is_active')]).toEqual([
      '2',
      'ann',
      '1',
    ]);
    expect(findInput(element, '#search').value).toBe('ann');
  });

  it('searches after a pause and starts again from the first page', async () => {
    await open('/providers?page=3');
    await show([testProvider], { current_page: 3, last_page: 3 });

    vi.useFakeTimers();
    typeInto(element, '#search', 'ann');
    vi.advanceTimersByTime(299);
    http.expectNone((r) => r.url === '/api/providers');
    vi.advanceTimersByTime(1);
    vi.useRealTimers();
    await harness.fixture.whenStable();

    const { params } = listRequest().request;
    expect([params.get('page'), params.get('search')]).toEqual(['1', 'ann']);
    expect(TestBed.inject(Router).url).toBe('/providers?search=ann');
  });

  it('filters by status and goes back to the first page', async () => {
    await open('/providers?page=2');
    await show([testProvider], { current_page: 2, last_page: 2 });

    const select = findSelect(element, '#status');
    select.value = 'false';
    select.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();

    const { params } = listRequest().request;
    expect([params.get('page'), params.get('is_active')]).toEqual(['1', '0']);
    expect(TestBed.inject(Router).url).toBe('/providers?is_active=false');
  });

  it('moves between pages', async () => {
    await open();
    await show([testProvider], { last_page: 3, total: 40 });

    buttonLabelled(element, 'Next').click();
    await harness.fixture.whenStable();

    expect(listRequest().request.params.get('page')).toBe('2');
  });

  describe('deleting', () => {
    async function ask(): Promise<void> {
      await openMenu(element, 'Actions for Marcus Reed', () => harness.fixture.whenStable());
      menuItem('Delete Marcus Reed').click();
      harness.detectChanges();
      await harness.fixture.whenStable();
    }

    const confirm = (): HTMLButtonElement =>
      buttonLabelled(find(element, '[role="alertdialog"]'), 'Delete');

    it('asks for confirmation and can be cancelled', async () => {
      await open();
      await show();

      await ask();
      expect(textOf(element, '#confirm-dialog-message')).toContain('Delete Marcus Reed?');

      buttonLabelled(element, 'Cancel').click();
      harness.detectChanges();

      expect(element.querySelector('[role="alertdialog"]')).toBeNull();
      http.expectNone('/api/providers/3');
    });

    it('removes the provider and reloads the list', async () => {
      await open();
      await show();
      await ask();

      confirm().click();
      http.expectOne('/api/providers/3').flush(null, { status: 204, statusText: 'No Content' });
      await harness.fixture.whenStable();

      expect(messages()).toEqual(['Marcus Reed was deleted.']);
      await show([]);
      expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    });

    it('reports a provider that has appointments, keeping the list as it is', async () => {
      await open();
      await show();
      await ask();

      confirm().click();
      http.expectOne('/api/providers/3').flush(
        {
          message: 'This provider has appointments and cannot be deleted. Deactivate it instead.',
          code: 'resource_in_use',
        },
        { status: 409, statusText: 'Conflict' },
      );
      await harness.fixture.whenStable();

      expect(messages()).toEqual([
        'This provider has appointments and cannot be deleted. Deactivate it instead.',
      ]);
      expect(textOf(element, 'tbody')).toContain('Marcus Reed');
    });

    it('reloads when the provider is already gone', async () => {
      await open();
      await show();
      await ask();

      confirm().click();
      http
        .expectOne('/api/providers/3')
        .flush({ message: 'Provider not found.' }, { status: 404, statusText: 'Not Found' });
      await harness.fixture.whenStable();

      expect(messages()).toEqual(['This provider no longer exists.']);
      await show([]);
    });

    it('steps back a page after deleting the last item of the page', async () => {
      await open('/providers?page=2');
      await show([testProvider], { current_page: 2, last_page: 2, total: 16, from: 16, to: 16 });
      await ask();

      confirm().click();
      http.expectOne('/api/providers/3').flush(null, { status: 204, statusText: 'No Content' });
      await harness.fixture.whenStable();

      expect(listRequest().request.params.get('page')).toBe('1');
    });
  });
});

describe('ProviderFormPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let router: Router;

  beforeEach(() => {
    http = setup({ path: 'providers', children: [] });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
  });

  async function open(url: string, provider = testProvider): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    element = routedElement(harness);
    const services = http.expectOne((r) => r.url === '/api/services');
    expect(services.request.params.get('per_page')).toBe('100');
    services.flush(pageOf([testService, inactiveService]));

    if (url.endsWith('/edit')) {
      http.expectOne('/api/providers/3').flush({ data: provider });
    }
    harness.detectChanges();
    await harness.fixture.whenStable();
  }

  async function submit(): Promise<void> {
    buttonLabelled(element, 'Save').click();
    await harness.fixture.whenStable();
  }

  it('creates a provider with the chosen services', async () => {
    await open('/providers/new');
    expect(textOf(element, 'h1')).toBe('New provider');
    expect(textOf(element, 'fieldset')).toContain('Cupping Therapy (inactive)');

    typeInto(element, '#name', '  Ana Lima ');
    typeInto(element, '#email', 'ana@schedulify.test');
    findInput(element, '#service-7').click();
    await submit();

    const request = http.expectOne('/api/providers');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Ana Lima',
      email: 'ana@schedulify.test',
      phone: null,
      specialty: null,
      is_active: true,
      service_ids: [7],
    });
    request.flush({ data: { ...testProvider, name: 'Ana Lima' } });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Ana Lima was created.']);
    expect(router.url).toBe('/providers');
  });

  it('validates before calling the API', async () => {
    await open('/providers/new');

    typeInto(element, '#email', 'not-an-email');
    typeInto(element, '#phone', '1'.repeat(31));
    await submit();

    expect(textOf(element, '#name-error')).toBe('This field is required.');
    expect(textOf(element, '#email-error')).toBe('Enter a valid email address.');
    expect(textOf(element, '#phone-error')).toBe('Use at most 30 characters.');
    http.expectNone('/api/providers');
  });

  it('shows server errors under the field and allows a retry', async () => {
    await open('/providers/new');
    typeInto(element, '#name', 'Ana Lima');
    typeInto(element, '#email', 'taken@schedulify.test');
    await submit();

    http.expectOne('/api/providers').flush(
      {
        errors: {
          email: ['The email has already been taken.'],
          'service_ids.0': ['Unknown service.'],
        },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(textOf(element, '#email-error')).toBe('The email has already been taken.');
    expect(textOf(element, '#service_ids-error')).toBe('Unknown service.');
    expect(buttonLabelled(element, 'Save').disabled).toBe(false);

    typeInto(element, '#email', 'free@schedulify.test');
    await submit();
    http.expectOne('/api/providers').flush({ data: testProvider });
  });

  it('fills the form when editing and saves every field', async () => {
    await open('/providers/3/edit');

    expect(textOf(element, 'h1')).toBe('Edit provider');
    expect(findInput(element, '#name').value).toBe('Marcus Reed');
    expect(findInput(element, '#phone').value).toBe('+1 (555) 201-1002');
    expect(findInput(element, '#service-7').checked).toBe(true);
    expect(findInput(element, '#service-8').checked).toBe(false);

    typeInto(element, '#specialty', '');
    findInput(element, '#is_active').click();
    findInput(element, '#service-7').click();
    await submit();

    const request = http.expectOne('/api/providers/3');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      name: 'Marcus Reed',
      email: 'marcus.reed@schedulify.test',
      phone: '+1 (555) 201-1002',
      specialty: null,
      is_active: false,
      service_ids: [],
    });
    request.flush({ data: testProvider });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Marcus Reed was updated.']);
  });

  it('leaves when the provider no longer exists', async () => {
    harness = await RouterTestingHarness.create('/providers/3/edit');
    http.expectOne((r) => r.url === '/api/services').flush(pageOf([testService]));
    http
      .expectOne('/api/providers/3')
      .flush({ message: 'Provider not found.' }, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['This provider no longer exists.']);
    expect(router.url).toBe('/providers');
  });

  it('offers a retry when loading fails', async () => {
    harness = await RouterTestingHarness.create('/providers/new');
    element = routedElement(harness);
    http
      .expectOne((r) => r.url === '/api/services')
      .flush(null, { status: 500, statusText: 'Server Error' });
    harness.detectChanges();
    expect(textOf(element, 'app-empty-state')).toContain('The form could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    http.expectOne((r) => r.url === '/api/services').flush(pageOf([testService]));
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(find(element, 'form')).toBeTruthy();
  });

  it('ignores ids that are not numbers', async () => {
    await RouterTestingHarness.create('/providers/abc/edit');

    expect(router.url).toBe('/providers');
    http.expectNone((r) => r.url === '/api/services');
  });
});
