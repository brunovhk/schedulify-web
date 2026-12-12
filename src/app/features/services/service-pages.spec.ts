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
  menuItem,
  menuItems,
  nextTask,
  openMenu,
  pickSuggestion,
  routedElement,
  searchCombobox,
  suggestions,
  textOf,
  typeInto,
} from '../../shared/testing/dom';
import { ServiceFormPage } from './service-form-page';
import { ServiceListPage } from './service-list-page';

const isAdmin = signal(true);
const longService = {
  ...testService,
  id: 9,
  name: 'Deep Tissue',
  duration_minutes: 90,
  price_cents: 12050,
  price: '120.50',
};

function setup(
  listRoute: Route = { path: 'services', component: ServiceListPage },
): HttpTestingController {
  isAdmin.set(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        listRoute,
        { path: 'services/new', component: ServiceFormPage },
        { path: 'services/:id/edit', component: ServiceFormPage },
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

describe('ServiceListPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;

  beforeEach(() => {
    http = setup();
  });

  afterEach(() => {
    http.verify();
  });

  const listRequest = (): TestRequest => http.expectOne((r) => r.url === '/api/services');

  async function open(url = '/services'): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    element = routedElement(harness);
    http.expectOne((r) => r.url === '/api/providers').flush(pageOf([testProvider]));
  }

  async function show(items = [testService, longService], meta = {}): Promise<void> {
    listRequest().flush(pageOf(items, meta));
    harness.detectChanges();
    await harness.fixture.whenStable();
  }

  it('shows durations, prices and status', async () => {
    await open();
    expect(element.querySelector('[data-skeleton-row]')).not.toBeNull();
    await show();

    const [first, second] = Array.from(element.querySelectorAll('tbody tr')).map(
      (row) => row.textContent,
    );
    expect(first).toContain('Physiotherapy Session');
    expect(first).toContain('Hands-on therapy.');
    expect(first).toContain('45 min');
    expect(first).toContain('$90.00');
    expect(first).toContain('Active');
    expect(second).toContain('1 h 30 min');
    expect(second).toContain('$120.50');
  });

  it('offers management actions to administrators only', async () => {
    await open();
    await show();
    expect(find(element, 'a[href="/services/new"]')).toBeTruthy();
    await openMenu(element, 'Actions for Deep Tissue', () => harness.fixture.whenStable());
    expect(menuItems()).toEqual(['Edit Deep Tissue', 'Delete Deep Tissue']);
    expect(menuItem('Edit Deep Tissue').getAttribute('href')).toBe('/services/9/edit');

    await closeMenu(() => harness.fixture.whenStable());
    isAdmin.set(false);
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(element.querySelector('a[href="/services/new"]')).toBeNull();
    expect(element.querySelector('button[aria-haspopup="menu"]')).toBeNull();
  });

  it('filters by provider using the loaded options', async () => {
    await open('/services?page=2');
    await show([testService], { current_page: 2, last_page: 2 });
    const settle = async (): Promise<void> => {
      await nextTask();
      await harness.fixture.whenStable();
    };
    await searchCombobox(element, '#provider', '', settle);
    expect(suggestions()).toEqual(['Marcus Reed']);

    pickSuggestion('Marcus Reed');
    await settle();

    const { params } = listRequest().request;
    expect([params.get('page'), params.get('provider_id')]).toEqual(['1', '3']);
    expect(TestBed.inject(Router).url).toBe('/services?provider_id=3');
  });

  it('keeps working when the provider options cannot be loaded', async () => {
    harness = await RouterTestingHarness.create('/services');
    element = routedElement(harness);
    http.expectOne((r) => r.url === '/api/providers').flush(null, { status: 500, statusText: 'x' });
    await show();

    await searchCombobox(element, '#provider', '', async () => {
      await nextTask();
      await harness.fixture.whenStable();
    });
    expect(suggestions()).toEqual([]);
    expect(textOf(element, 'tbody')).toContain('Deep Tissue');
  });

  it('explains empty and failed lists', async () => {
    await open('/services?search=zzz');
    await show([]);
    expect(textOf(element, 'section')).toContain('No services match your filters.');

    await harness.navigateByUrl('/services');
    listRequest().flush(null, { status: 500, statusText: 'Server Error' });
    harness.detectChanges();
    expect(textOf(element, 'section')).toContain('The services could not be loaded.');
  });

  it('deletes after confirmation and reports services that are in use', async () => {
    await open();
    await show();

    await openMenu(element, 'Actions for Deep Tissue', () => harness.fixture.whenStable());
    menuItem('Delete Deep Tissue').click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    expect(textOf(element, '#confirm-dialog-message')).toContain(
      'A service with appointments cannot be deleted',
    );

    buttonLabelled(find(element, '[role="alertdialog"]'), 'Delete').click();
    http.expectOne('/api/services/9').flush(
      {
        message: 'This service has appointments and cannot be deleted. Deactivate it instead.',
        code: 'resource_in_use',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await harness.fixture.whenStable();
    expect(messages()).toEqual([
      'This service has appointments and cannot be deleted. Deactivate it instead.',
    ]);

    await openMenu(element, 'Actions for Deep Tissue', () => harness.fixture.whenStable());
    menuItem('Delete Deep Tissue').click();
    harness.detectChanges();
    await harness.fixture.whenStable();
    buttonLabelled(find(element, '[role="alertdialog"]'), 'Delete').click();
    http.expectOne('/api/services/9').flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();

    expect(messages()).toContain('Deep Tissue was deleted.');
    await show([testService]);
  });
});

describe('ServiceFormPage', () => {
  let http: HttpTestingController;
  let harness: RouterTestingHarness;
  let element: HTMLElement;
  let router: Router;

  beforeEach(() => {
    http = setup({ path: 'services', children: [] });
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    http.verify();
  });

  async function open(url: string): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    element = routedElement(harness);

    if (url.endsWith('/edit')) {
      http.expectOne('/api/services/7').flush({ data: testService });
      const offering = http.expectOne((r) => r.url === '/api/providers');
      expect(offering.request.params.get('service_id')).toBe('7');
      offering.flush(pageOf([testProvider]));
    }
    harness.detectChanges();
    await harness.fixture.whenStable();
  }

  async function submit(): Promise<void> {
    buttonLabelled(element, 'Save').click();
    await harness.fixture.whenStable();
  }

  it('creates a service, converting the price to cents', async () => {
    await open('/services/new');
    expect(textOf(element, 'h1')).toBe('New service');
    expect(findInput(element, '#duration_minutes').value).toBe('30');
    expect(element.querySelector('#offered-by')).toBeNull();

    typeInto(element, '#name', ' Reiki ');
    typeInto(element, '#description', '');
    typeInto(element, '#duration_minutes', '45');
    typeInto(element, '#price', '50.5');
    await submit();

    const request = http.expectOne('/api/services');
    expect(request.request.body).toEqual({
      name: 'Reiki',
      description: null,
      duration_minutes: 45,
      price_cents: 5050,
      is_active: true,
    });
    request.flush({ data: { ...testService, name: 'Reiki' } });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Reiki was created.']);
    expect(router.url).toBe('/services');
  });

  it.each([
    ['#duration_minutes', '47', '#duration_minutes-error', 'Must be a multiple of 5.'],
    ['#duration_minutes', '3', '#duration_minutes-error', 'Must be at least 5.'],
    ['#duration_minutes', '500', '#duration_minutes-error', 'Must be at most 480.'],
    ['#price', 'abc', '#price-error', 'Enter an amount such as 90 or 90.50.'],
    ['#price', '100000.01', '#price-error', 'Must be at most 100000.'],
    ['#price', '', '#price-error', 'This field is required.'],
    ['#name', '', '#name-error', 'This field is required.'],
    ['#description', 'x'.repeat(2001), '#description-error', 'Use at most 2000 characters.'],
  ])('rejects %s = "%s" before calling the API', async (field, value, error, message) => {
    await open('/services/new');
    typeInto(element, '#name', 'Reiki');
    typeInto(element, '#price', '10');
    typeInto(element, field, value);

    await submit();

    expect(textOf(element, error)).toBe(message);
    http.expectNone('/api/services');
  });

  it('shows server errors, including the price', async () => {
    await open('/services/new');
    typeInto(element, '#name', 'Reiki');
    typeInto(element, '#price', '10');
    await submit();

    http
      .expectOne('/api/services')
      .flush(
        { errors: { name: ['The name has already been taken.'], price_cents: ['Too expensive.'] } },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(textOf(element, '#name-error')).toBe('The name has already been taken.');
    expect(textOf(element, '#price-error')).toBe('Too expensive.');

    typeInto(element, '#name', 'Reiki Plus');
    await submit();
    http.expectOne('/api/services').flush({ data: testService });
  });

  it('fills the form when editing and lists who offers the service', async () => {
    await open('/services/7/edit');

    expect(textOf(element, 'h1')).toBe('Edit service');
    expect(findInput(element, '#price').value).toBe('90.00');
    expect(findInput(element, '#duration_minutes').value).toBe('45');
    expect(textOf(element, '#offered-by + ul')).toBe('Marcus Reed');

    typeInto(element, '#price', '95');
    findInput(element, '#is_active').click();
    await submit();

    const request = http.expectOne('/api/services/7');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({
      name: 'Physiotherapy Session',
      description: 'Hands-on therapy.',
      duration_minutes: 45,
      price_cents: 9500,
      is_active: false,
    });
    request.flush({ data: testService });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Physiotherapy Session was updated.']);
  });

  it('leaves when the service no longer exists', async () => {
    harness = await RouterTestingHarness.create('/services/7/edit');
    http
      .expectOne('/api/services/7')
      .flush({ message: 'Service not found.' }, { status: 404, statusText: 'Not Found' });
    expect(http.expectOne((r) => r.url === '/api/providers').cancelled).toBe(true);
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['This service no longer exists.']);
    expect(router.url).toBe('/services');
  });

  it('offers a retry when loading fails', async () => {
    harness = await RouterTestingHarness.create('/services/7/edit');
    element = routedElement(harness);
    http.expectOne('/api/services/7').flush(null, { status: 500, statusText: 'Server Error' });
    expect(http.expectOne((r) => r.url === '/api/providers').cancelled).toBe(true);
    harness.detectChanges();
    expect(textOf(element, 'app-empty-state')).toContain('The form could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    http.expectOne('/api/services/7').flush({ data: testService });
    http.expectOne((r) => r.url === '/api/providers').flush(pageOf([]));
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(find(element, 'form')).toBeTruthy();
    expect(textOf(element, '#offered-by + p')).toBe('No provider offers this service yet.');
  });

  it('ignores ids that are not numbers', async () => {
    await RouterTestingHarness.create('/services/abc/edit');

    expect(router.url).toBe('/services');
  });
});
