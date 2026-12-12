import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Route, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { pageOf, testAppointment, testClient } from '../../shared/models/testing';
import {
  buttonLabelled,
  closeMenu,
  find,
  findInput,
  menuItem,
  menuItems,
  openMenu,
  routedElement,
  textOf,
  typeInto,
} from '../../shared/testing/dom';
import { ClientDetailPage } from './client-detail-page';
import { ClientFormPage } from './client-form-page';
import { ClientListPage } from './client-list-page';

const isAdmin = signal(true);

function setup(listRoute: Route = { path: 'clients', component: ClientListPage }) {
  isAdmin.set(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        listRoute,
        { path: 'clients/new', component: ClientFormPage },
        { path: 'clients/:id/edit', component: ClientFormPage },
        { path: 'clients/:id', component: ClientDetailPage },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { isAdmin } },
    ],
  });

  return { http: TestBed.inject(HttpTestingController), router: TestBed.inject(Router) };
}

const messages = (): string[] =>
  TestBed.inject(NotificationService)
    .toasts()
    .map((toast) => toast.message);

describe('ClientListPage', () => {
  it('lists clients and lets everyone view and edit them', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create('/clients');
    const element = routedElement(harness);

    expect(element.querySelector('[data-skeleton-row]')).not.toBeNull();
    http.expectOne((r) => r.url === '/api/clients').flush(pageOf([testClient]));
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(textOf(element, 'tbody tr')).toContain('Jane Doe');
    expect(textOf(element, 'tbody tr')).toContain('jane.doe@example.com');
    expect(textOf(element, 'tbody tr')).toContain('+1 (555) 010-0100');
    await openMenu(element, 'Actions for Jane Doe', () => harness.fixture.whenStable());
    expect(menuItems()).toEqual(['View Jane Doe', 'Edit Jane Doe', 'Delete Jane Doe']);
    expect(menuItem('View Jane Doe').getAttribute('href')).toBe('/clients/5');
    expect(menuItem('Edit Jane Doe').getAttribute('href')).toBe('/clients/5/edit');

    await closeMenu(() => harness.fixture.whenStable());
    isAdmin.set(false);
    harness.detectChanges();
    await harness.fixture.whenStable();
    await openMenu(element, 'Actions for Jane Doe', () => harness.fixture.whenStable());
    expect(menuItems()).toEqual(['View Jane Doe', 'Edit Jane Doe']);
    http.verify();
  });

  it('searches from the URL and explains an empty result', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create('/clients?search=zed');
    const element = routedElement(harness);

    const request = http.expectOne((r) => r.url === '/api/clients');
    expect(request.request.params.get('search')).toBe('zed');
    request.flush(pageOf([]));
    harness.detectChanges();

    expect(textOf(element, 'section')).toContain('No clients match your search.');
    http.verify();
  });

  it('offers a retry when loading fails', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create('/clients');
    const element = routedElement(harness);

    http.expectOne((r) => r.url === '/api/clients').flush(null, { status: 500, statusText: 'x' });
    harness.detectChanges();
    expect(textOf(element, 'section')).toContain('The clients could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    http.expectOne((r) => r.url === '/api/clients').flush(pageOf([testClient]));
    harness.detectChanges();
    expect(textOf(element, 'tbody')).toContain('Jane Doe');
    http.verify();
  });

  it('deletes after confirmation and reports a client with appointments', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create('/clients');
    const element = routedElement(harness);

    http.expectOne((r) => r.url === '/api/clients').flush(pageOf([testClient]));
    harness.detectChanges();
    await openMenu(element, 'Actions for Jane Doe', () => harness.fixture.whenStable());
    menuItem('Delete Jane Doe').click();
    harness.detectChanges();
    await harness.fixture.whenStable();

    buttonLabelled(find(element, '[role="alertdialog"]'), 'Delete').click();
    http
      .expectOne('/api/clients/5')
      .flush(
        { message: 'This client has appointments and cannot be deleted.', code: 'resource_in_use' },
        { status: 409, statusText: 'Conflict' },
      );
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['This client has appointments and cannot be deleted.']);
    expect(textOf(element, 'tbody')).toContain('Jane Doe');
    http.verify();
  });
});

describe('ClientFormPage', () => {
  async function open(url: string) {
    const context = setup({ path: 'clients', children: [] });
    const harness = await RouterTestingHarness.create(url);

    return { ...context, harness, element: routedElement(harness) };
  }

  it('creates a client with trimmed values and null for empty optional fields', async () => {
    const { http, harness, element, router } = await open('/clients/new');

    typeInto(element, '#name', ' Jane Doe ');
    typeInto(element, '#email', 'jane.doe@example.com');
    buttonLabelled(element, 'Save').click();

    const request = http.expectOne('/api/clients');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'Jane Doe',
      email: 'jane.doe@example.com',
      phone: null,
      notes: null,
    });
    request.flush({ data: testClient });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Jane Doe was created.']);
    expect(router.url).toBe('/clients');
  });

  it('validates before calling the API', async () => {
    const { http, element, harness } = await open('/clients/new');

    typeInto(element, '#email', 'nope');
    typeInto(element, '#notes', 'x'.repeat(2001));
    buttonLabelled(element, 'Save').click();
    await harness.fixture.whenStable();

    expect(textOf(element, '#name-error')).toBe('This field is required.');
    expect(textOf(element, '#email-error')).toBe('Enter a valid email address.');
    expect(textOf(element, '#notes-error')).toBe('Use at most 2000 characters.');
    http.expectNone('/api/clients');
  });

  it('shows a taken email under the field', async () => {
    const { http, element, harness } = await open('/clients/new');

    typeInto(element, '#name', 'Jane');
    typeInto(element, '#email', 'taken@example.com');
    buttonLabelled(element, 'Save').click();
    http
      .expectOne('/api/clients')
      .flush(
        { errors: { email: ['The email has already been taken.'] } },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(textOf(element, '#email-error')).toBe('The email has already been taken.');
  });

  it('fills the form when editing and saves with PATCH', async () => {
    const { http, harness, element } = await open('/clients/5/edit');

    http.expectOne('/api/clients/5').flush({ data: testClient });
    harness.detectChanges();
    expect(textOf(element, 'h1')).toBe('Edit client');
    expect(findInput(element, '#name').value).toBe('Jane Doe');
    expect(find(element, '#notes')).toHaveProperty('value', 'Prefers mornings.');

    typeInto(element, '#phone', '');
    buttonLabelled(element, 'Save').click();

    const request = http.expectOne('/api/clients/5');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toMatchObject({ phone: null, notes: 'Prefers mornings.' });
    request.flush({ data: testClient });
    await harness.fixture.whenStable();
    expect(messages()).toEqual(['Jane Doe was updated.']);
  });

  it('leaves when the client no longer exists, and ignores bad ids', async () => {
    const { http, harness, router } = await open('/clients/5/edit');

    http
      .expectOne('/api/clients/5')
      .flush({ message: 'Not found.' }, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();
    expect(messages()).toEqual(['This client no longer exists.']);
    expect(router.url).toBe('/clients');

    await router.navigateByUrl('/clients/abc/edit');
    await harness.fixture.whenStable();
    expect(router.url).toBe('/clients');
    http.verify();
  });
});

describe('ClientDetailPage', () => {
  async function open(url = '/clients/5') {
    const context = setup({ path: 'clients', children: [] });
    const harness = await RouterTestingHarness.create(url);

    return { ...context, harness, element: routedElement(harness) };
  }

  it('shows the contact details and the appointment history', async () => {
    const { http, harness, element } = await open();

    http.expectOne('/api/clients/5').flush({ data: testClient });
    const history = http.expectOne((r) => r.url === '/api/appointments');
    expect(history.request.params.get('client_id')).toBe('5');
    history.flush(pageOf([testAppointment]));
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(textOf(element, 'h1')).toBe('Jane Doe');
    expect(textOf(element, 'dl')).toContain('jane.doe@example.com');
    expect(textOf(element, 'dl')).toContain('Prefers mornings.');
    expect(textOf(element, 'tbody tr')).toContain('Jan 7, 2030');
    expect(textOf(element, 'tbody tr')).toContain('9:00 AM');
    expect(textOf(element, 'tbody tr')).toContain('Physiotherapy Session');
    expect(textOf(element, 'tbody tr')).toContain('Marcus Reed');
    expect(textOf(element, 'tbody tr')).toContain('Scheduled');
    expect(find(element, 'a[href="/clients/5/edit"]')).toBeTruthy();
    expect(find(element, 'a[href="/appointments/new?client_id=5"]')).toBeTruthy();
    http.verify();
  });

  it('says so when the client has no appointments', async () => {
    const { http, harness, element } = await open();

    http.expectOne('/api/clients/5').flush({ data: testClient });
    http.expectOne((r) => r.url === '/api/appointments').flush(pageOf([]));
    harness.detectChanges();

    expect(textOf(element, 'section')).toContain('This client has no appointments yet.');
  });

  it('pages through the history', async () => {
    const { http, harness, element } = await open();

    http.expectOne('/api/clients/5').flush({ data: testClient });
    http
      .expectOne((r) => r.url === '/api/appointments')
      .flush(pageOf([testAppointment], { last_page: 2, total: 20 }));
    harness.detectChanges();

    buttonLabelled(element, 'Next').click();
    expect(http.expectOne((r) => r.url === '/api/appointments').request.params.get('page')).toBe(
      '2',
    );
  });

  it('leaves when the client no longer exists', async () => {
    const { http, harness, router } = await open();

    http
      .expectOne('/api/clients/5')
      .flush({ message: 'Not found.' }, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['This client no longer exists.']);
    expect(router.url).toBe('/clients');
  });

  it('offers a retry when the client cannot be loaded', async () => {
    const { http, harness, element } = await open();

    http.expectOne('/api/clients/5').flush(null, { status: 500, statusText: 'x' });
    harness.detectChanges();
    expect(textOf(element, 'app-empty-state')).toContain('The client could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    http.expectOne('/api/clients/5').flush({ data: testClient });
    http.expectOne((r) => r.url === '/api/appointments').flush(pageOf([]));
    harness.detectChanges();
    expect(textOf(element, 'h1')).toBe('Jane Doe');
  });
});
