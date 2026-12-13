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
import { Appointment, Availability } from '../../shared/models/appointment.model';
import {
  pageOf,
  testAppointment,
  testClient,
  testProvider,
  testService,
} from '../../shared/models/testing';
import {
  buttonLabelled,
  choose,
  closeMenu,
  find,
  findInput,
  findSelect,
  menuItem,
  menuTexts,
  nextTask,
  openMenu,
  pickDay,
  pickSuggestion,
  routedElement,
  searchCombobox,
  textOf,
  typeInto,
} from '../../shared/testing/dom';
import { dayFromToday } from '../../shared/formatters';
import { AppointmentFormPage } from './appointment-form-page';
import { AppointmentListPage } from './appointment-list-page';
import { ReschedulePage } from './reschedule-page';

const isAdmin = signal(true);

const confirmedAndStarted: Appointment = {
  ...testAppointment,
  id: 13,
  status: 'confirmed',
  status_label: 'Confirmed',
  starts_at: '2020-01-07T09:00:00+00:00',
  ends_at: '2020-01-07T09:45:00+00:00',
};

/** A day the day picker accepts. */
const bookableDay = dayFromToday(2);

const availability: Availability = {
  provider_id: 3,
  service_id: 7,
  date: bookableDay,
  duration_minutes: 45,
  slots: [
    { starts_at: '2030-01-07T09:00:00+00:00', ends_at: '2030-01-07T09:45:00+00:00' },
    { starts_at: '2030-01-07T09:15:00+00:00', ends_at: '2030-01-07T10:00:00+00:00' },
  ],
};

function setup(listRoute: Route = { path: 'appointments', children: [] }) {
  isAdmin.set(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        listRoute,
        { path: 'appointments/new', component: AppointmentFormPage },
        { path: 'appointments/:id/reschedule', component: ReschedulePage },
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

describe('AppointmentListPage', () => {
  async function open(url = '/appointments') {
    const context = setup({ path: 'appointments', component: AppointmentListPage });
    const harness = await RouterTestingHarness.create(url);
    const element = routedElement(harness);

    context.http.expectOne((r) => r.url === '/api/providers').flush(pageOf([testProvider]));

    const list = (): TestRequest => context.http.expectOne((r) => r.url === '/api/appointments');
    const show = async (
      items: readonly Appointment[],
      meta = {},
      request: TestRequest = list(),
    ): Promise<void> => {
      request.flush(pageOf(items, meta));
      harness.detectChanges();
      await harness.fixture.whenStable();
    };

    const settle = async (): Promise<void> => {
      await nextTask();
      await harness.fixture.whenStable();
    };
    const action = async (label: string, index = 0): Promise<void> => {
      await openMenu(element, "Actions for Jane Doe's appointment", settle, index);
      menuItem(label).click();
      harness.detectChanges();
      await harness.fixture.whenStable();
    };

    return { ...context, harness, element, list, show, settle, action };
  }

  it('shows each appointment with its time in UTC and status', async () => {
    const { element, show, http } = await open();

    expect(element.querySelector('[data-skeleton-row]')).not.toBeNull();
    await show([testAppointment]);

    const row = textOf(element, 'tbody tr');
    expect(row).toContain('Jan 7, 2030');
    expect(row).toContain('9:00 AM–9:45 AM');
    expect(row).toContain('Jane Doe');
    expect(row).toContain('Physiotherapy Session');
    expect(row).toContain('Marcus Reed');
    expect(row).toContain('Scheduled');
    expect(find(element, 'tbody a[href="/clients/5"]')).toBeTruthy();
    expect(textOf(element, 'p')).toContain('Times are shown in UTC.');
    http.verify();
  });

  it('offers the actions that fit the status', async () => {
    const { element, show, settle } = await open();

    await show([testAppointment, confirmedAndStarted]);

    await openMenu(element, "Actions for Jane Doe's appointment", settle, 0);
    expect(menuTexts()).toEqual(['Confirm', 'Cancel', 'Reschedule']);
    await closeMenu(settle);

    await openMenu(element, "Actions for Jane Doe's appointment", settle, 1);
    expect(menuTexts()).toEqual(['Complete', 'No-show', 'Cancel', 'Reschedule']);
  });

  it('hides the no-show action from staff', async () => {
    const { element, show, harness, settle } = await open();

    await show([confirmedAndStarted]);
    isAdmin.set(false);
    harness.detectChanges();

    await openMenu(element, "Actions for Jane Doe's appointment", settle);
    expect(menuTexts()).toContain('Complete');
    expect(menuTexts()).not.toContain('No-show');
  });

  it('changes the status and reloads', async () => {
    const { http, show, list, harness, action } = await open();

    await show([testAppointment]);
    await action("Confirm Jane Doe's appointment");

    const request = http.expectOne('/api/appointments/12/status');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ status: 'confirmed' });
    request.flush({ data: { ...testAppointment, status: 'confirmed' } });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(["Jane Doe's appointment is now confirmed."]);
    list().flush(pageOf([]));
  });

  it('shows the new status before the server answers', async () => {
    const { http, element, show, list, harness, action } = await open();

    await show([testAppointment]);
    expect(textOf(element, 'tbody')).toContain('Scheduled');
    await action("Confirm Jane Doe's appointment");

    // The request is still open, yet the row already reads as confirmed.
    expect(textOf(element, 'tbody')).toContain('Confirmed');
    http.expectOne('/api/appointments/12/status').flush({
      data: { ...testAppointment, status: 'confirmed' },
    });
    await harness.fixture.whenStable();
    list().flush(pageOf([{ ...testAppointment, status: 'confirmed' }]));
  });

  it('puts the old status back when the change is refused', async () => {
    const { http, element, show, list, harness, action } = await open();

    await show([testAppointment]);
    await action("Confirm Jane Doe's appointment");
    expect(textOf(element, 'tbody')).toContain('Confirmed');

    http
      .expectOne('/api/appointments/12/status')
      .flush(
        { message: 'No.', code: 'invalid_status_transition' },
        { status: 422, statusText: 'x' },
      );
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(textOf(element, 'tbody')).toContain('Scheduled');
    expect(textOf(element, 'tbody')).not.toContain('Confirmed');
    expect(messages()).toEqual(['No.']);
    list().flush(pageOf([testAppointment]));
  });

  it('asks before cancelling', async () => {
    const { http, element, show, list, harness, action } = await open();

    await show([testAppointment]);
    await action("Cancel Jane Doe's appointment");

    const dialog = find(element, '[role="alertdialog"]');
    expect(dialog.textContent).toContain('will be cancelled');
    buttonLabelled(dialog, 'Keep appointment').click();
    harness.detectChanges();
    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
    http.expectNone('/api/appointments/12/status');

    await action("Cancel Jane Doe's appointment");
    buttonLabelled(find(element, '[role="alertdialog"]'), 'Cancel appointment').click();

    const request = http.expectOne('/api/appointments/12/status');
    expect(request.request.body).toEqual({ status: 'cancelled' });
    request.flush({ data: { ...testAppointment, status: 'cancelled' } });
    list().flush(pageOf([]));
  });

  it('reports a refused change and refreshes what is on screen', async () => {
    const { http, show, list, harness, action } = await open();

    await show([testAppointment]);
    await action("Confirm Jane Doe's appointment");
    http.expectOne('/api/appointments/12/status').flush(
      {
        message: 'An appointment cannot move from "cancelled" to "confirmed".',
        code: 'invalid_status_transition',
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['An appointment cannot move from "cancelled" to "confirmed".']);
    list().flush(pageOf([{ ...testAppointment, status: 'cancelled' }]));
  });

  it('filters through the URL and starts again from the first page', async () => {
    const { element, show, list, harness, settle } = await open('/appointments?page=2');

    await show([testAppointment], { current_page: 2, last_page: 2 });
    await searchCombobox(element, '#provider', 'marcus', settle);
    pickSuggestion('Marcus Reed');
    await harness.fixture.whenStable();
    let request = list();
    expect([request.request.params.get('page'), request.request.params.get('provider_id')]).toEqual(
      ['1', '3'],
    );
    expect(TestBed.inject(Router).url).toBe('/appointments?provider_id=3');
    await show([testAppointment], {}, request);

    choose(element, '#status', 'Confirmed');
    await harness.fixture.whenStable();
    request = list();
    expect(request.request.params.get('status')).toBe('confirmed');
    await show([], {}, request);

    typeInto(element, '#date', '2030-01-07');
    element.querySelector('#date')?.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    request = list();
    expect(request.request.params.get('date')).toBe('2030-01-07');
    await show([], {}, request);

    expect(textOf(element, 'section')).toContain('No appointments match your filters.');
    buttonLabelled(element, 'Clear filters').click();
    await harness.fixture.whenStable();
    expect(list().request.params.keys()).toEqual(['page']);
  });

  it('searches clients on the server and filters by the one chosen', async () => {
    const { element, show, list, http, harness, settle } = await open();

    await show([testAppointment]);
    findInput(element, '#client').dispatchEvent(new Event('focus'));
    findInput(element, '#client').value = 'jane';
    findInput(element, '#client').dispatchEvent(new Event('input'));
    // The search starts after the combobox's debounce.
    let search = http.match((r) => r.url === '/api/clients');
    for (let attempt = 0; attempt < 30 && search.length === 0; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      search = http.match((r) => r.url === '/api/clients');
    }
    expect(search).toHaveLength(1);
    expect(search[0]?.request.params.get('search')).toBe('jane');
    search[0]?.flush(pageOf([testClient]));
    await settle();
    pickSuggestion('Jane Doe');
    await harness.fixture.whenStable();

    const request = list();
    expect([request.request.params.get('page'), request.request.params.get('client_id')]).toEqual([
      '1',
      String(testClient.id),
    ]);
    await show([testAppointment], {}, request);
    expect(TestBed.inject(Router).url).toBe(`/appointments?client_id=${String(testClient.id)}`);
  });

  it('keeps the filter when the name of the chosen client cannot be loaded', async () => {
    const { element, list, show, http, harness } = await open('/appointments?client_id=5');

    await show([], {}, list());
    http.expectOne('/api/clients/5').flush(null, { status: 404, statusText: 'x' });
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/appointments?client_id=5');
    expect(findInput(element, '#client').getAttribute('role')).toBe('combobox');
  });

  it('starts from the filters in the URL, with the matching options selected', async () => {
    const { element, list, show, http, harness } = await open(
      '/appointments?provider_id=3&client_id=5&status=confirmed&date=2030-01-07',
    );

    const request = list();
    const { params } = request.request;
    expect(Object.fromEntries(params.keys().map((key) => [key, params.get(key)]))).toEqual({
      page: '1',
      provider_id: '3',
      client_id: '5',
      status: 'confirmed',
      date: '2030-01-07',
    });
    await show([], {}, request);
    // The client's name comes from the API, as the client may not be on the first page of results.
    http.expectOne('/api/clients/5').flush({ data: testClient });
    await harness.fixture.whenStable();

    expect(findInput(element, '#provider').value).toBe('Marcus Reed');
    expect(findInput(element, '#client').value).toBe('Jane Doe');
    expect(findSelect(element, '#status').value).toBe('confirmed');
    expect(findInput(element, '#date').value).toBe('2030-01-07');
  });

  it('explains an empty list and offers a retry on failure', async () => {
    const { element, show, harness, list } = await open();

    await show([]);
    expect(textOf(element, 'section')).toContain('There are no appointments yet.');

    await harness.navigateByUrl('/appointments?status=cancelled');
    list().flush(null, { status: 500, statusText: 'x' });
    harness.detectChanges();
    expect(textOf(element, 'section')).toContain('The appointments could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    await show([testAppointment]);
    expect(textOf(element, 'tbody')).toContain('Jane Doe');
  });

  it('still lists appointments when the filter options cannot be loaded', async () => {
    const context = setup({ path: 'appointments', component: AppointmentListPage });
    const harness = await RouterTestingHarness.create('/appointments');

    context.http
      .expectOne((r) => r.url === '/api/providers')
      .flush(null, { status: 500, statusText: 'x' });
    context.http.expectOne((r) => r.url === '/api/appointments').flush(pageOf([testAppointment]));
    harness.detectChanges();

    expect(textOf(routedElement(harness), 'tbody')).toContain('Jane Doe');
  });
});

describe('AppointmentFormPage', () => {
  async function open(url = '/appointments/new') {
    const context = setup();
    const harness = await RouterTestingHarness.create(url);
    const element = routedElement(harness);

    const services = context.http.expectOne((r) => r.url === '/api/services');
    expect(services.request.params.get('is_active')).toBe('1');
    services.flush(pageOf([testService]));
    harness.detectChanges();
    await harness.fixture.whenStable();

    const settle = async (): Promise<void> => {
      harness.detectChanges();
      await harness.fixture.whenStable();
    };

    return { ...context, harness, element, settle };
  }

  /** Searches the clients on the server and picks one. */
  async function chooseClient(context: Awaited<ReturnType<typeof open>>) {
    const { http, element, settle } = context;

    findInput(element, '#client_id').dispatchEvent(new Event('focus'));
    findInput(element, '#client_id').value = 'jane';
    findInput(element, '#client_id').dispatchEvent(new Event('input'));
    // The search starts after the combobox's debounce.
    let search = http.match((r) => r.url === '/api/clients');
    for (let attempt = 0; attempt < 30 && search.length === 0; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      search = http.match((r) => r.url === '/api/clients');
    }
    expect(search).toHaveLength(1);
    expect(search[0]?.request.params.get('search')).toBe('jane');
    search[0]?.flush(pageOf([testClient]));
    await settle();
    pickSuggestion('Jane Doe');
    await settle();
  }

  /** Chooses a provider from the list offered for the service. */
  async function chooseProvider(context: Awaited<ReturnType<typeof open>>) {
    findInput(context.element, '#provider_id').dispatchEvent(new Event('focus'));
    await context.settle();
    await nextTask();
    await context.settle();
    pickSuggestion('Marcus Reed');
    await context.settle();
  }

  /** Chooses a service, loads its providers, then a provider and a day, and returns the slots request. */
  async function fillUpToSlots(context: Awaited<ReturnType<typeof open>>) {
    const { http, element, settle } = context;

    await chooseClient(context);
    choose(element, '#service_id', 'Physiotherapy Session');
    const providers = http.expectOne((r) => r.url === '/api/providers');
    expect(providers.request.params.get('service_id')).toBe('7');
    expect(providers.request.params.get('is_active')).toBe('1');
    providers.flush(pageOf([testProvider]));
    await settle();

    await chooseProvider(context);
    await pickDay(element, bookableDay, settle);

    const slots = http.expectOne((r) => r.url === '/api/providers/3/availability');
    expect(slots.request.params.get('service_id')).toBe('7');
    expect(slots.request.params.get('date')).toBe(bookableDay);
    slots.flush({ data: availability });
    await settle();
  }

  it('waits for a service before offering providers or times', async () => {
    const { element, http } = await open();

    expect(findInput(element, '#provider_id').placeholder).toBe('Choose a service first');
    expect(textOf(element, 'app-slot-picker')).toContain(
      'Choose a service, a provider and a day to see open times.',
    );
    http.expectNone((r) => r.url.endsWith('/availability'));
  });

  it('books the chosen time', async () => {
    const context = await open();
    const { http, element, harness, router, settle } = context;

    await fillUpToSlots(context);
    expect(
      Array.from(element.querySelectorAll('app-slot-picker [aria-pressed]')).map((b) =>
        b.textContent.replaceAll('\u202f', ' ').trim(),
      ),
    ).toEqual(['9:00 AM', '9:15 AM']);

    buttonLabelled(element, '9:15 AM').click();
    await settle();
    expect(buttonLabelled(element, '9:15 AM').getAttribute('aria-pressed')).toBe('true');
    typeInto(element, '#notes', '  First visit. ');
    buttonLabelled(element, 'Book appointment').click();

    const request = http.expectOne('/api/appointments');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      client_id: 5,
      service_id: 7,
      provider_id: 3,
      starts_at: '2030-01-07T09:15:00+00:00',
      notes: 'First visit.',
    });
    request.flush({ data: testAppointment });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Appointment booked for Jane Doe.']);
    expect(router.url).toBe('/appointments');
  });

  it('asks for everything and for a time before booking', async () => {
    const { http, element, settle } = await open();

    buttonLabelled(element, 'Book appointment').click();
    await settle();

    expect(textOf(element, '#client_id-error')).toBe('This field is required.');
    expect(textOf(element, '#service_id-error')).toBe('This field is required.');
    expect(textOf(element, '#provider_id-error')).toBe('This field is required.');
    expect(textOf(element, '#date-error')).toBe('This field is required.');
    expect(textOf(element, '#time-error')).toBe('Choose a time.');
    http.expectNone('/api/appointments');
  });

  it('forgets the provider and time when the service changes', async () => {
    const context = await open();
    const { http, element, settle } = context;

    await fillUpToSlots(context);
    buttonLabelled(element, '9:00 AM').click();
    await settle();

    choose(element, '#service_id', 'Choose a service');
    await settle();

    expect(findInput(element, '#provider_id').value).toBe('');
    expect(textOf(element, 'app-slot-picker')).toContain('Choose a service');
    http.expectNone((r) => r.url.endsWith('/availability'));
  });

  it('says when no active provider offers the service', async () => {
    const { http, element, settle } = await open();

    choose(element, '#service_id', 'Physiotherapy Session');
    http.expectOne((r) => r.url === '/api/providers').flush(pageOf([]));
    await settle();
    findInput(element, '#provider_id').dispatchEvent(new Event('focus'));
    await nextTask();
    await settle();

    expect(document.querySelector('[role="listbox"]')?.textContent).toContain(
      'No active provider offers this service.',
    );
  });

  it('shows why times cannot be listed, and can try again', async () => {
    const context = await open();
    const { http, element, settle } = context;

    await chooseClient(context);
    choose(element, '#service_id', 'Physiotherapy Session');
    http.expectOne((r) => r.url === '/api/providers').flush(pageOf([testProvider]));
    await settle();
    await chooseProvider(context);
    await pickDay(element, bookableDay, settle);

    http
      .expectOne((r) => r.url === '/api/providers/3/availability')
      .flush(
        {
          message: 'The selected provider does not offer this service.',
          code: 'service_not_offered',
        },
        { status: 422, statusText: 'Unprocessable Content' },
      );
    await settle();
    expect(textOf(element, 'app-slot-picker')).toContain('does not offer this service');

    buttonLabelled(element, 'Try again').click();
    await settle();
    http
      .expectOne((r) => r.url === '/api/providers/3/availability')
      .flush({ data: { ...availability, slots: [] } });
    await settle();
    expect(textOf(element, 'app-slot-picker')).toContain('There are no open times on this day.');
  });

  it('shows a time taken in the meantime and lists the open ones again', async () => {
    const context = await open();
    const { http, element, settle } = context;

    await fillUpToSlots(context);
    buttonLabelled(element, '9:00 AM').click();
    await settle();
    buttonLabelled(element, 'Book appointment').click();

    http.expectOne('/api/appointments').flush(
      {
        message: 'The provider already has an appointment at the requested time.',
        code: 'slot_unavailable',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();

    expect(textOf(element, '[role="alert"]')).toContain('already has an appointment');
    http
      .expectOne((r) => r.url === '/api/providers/3/availability')
      .flush({ data: { ...availability, slots: availability.slots.slice(1) } });
    await settle();
    expect(Array.from(element.querySelectorAll('app-slot-picker [aria-pressed]'))).toHaveLength(1);
    expect(buttonLabelled(element, 'Book appointment').disabled).toBe(false);
  });

  it('shows a refused booking rule as a message', async () => {
    const context = await open();
    const { http, element, settle } = context;

    await fillUpToSlots(context);
    buttonLabelled(element, '9:00 AM').click();
    await settle();
    buttonLabelled(element, 'Book appointment').click();
    http.expectOne('/api/appointments').flush(
      {
        message: 'The selected service is inactive and cannot be booked.',
        code: 'service_inactive',
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    await settle();

    expect(textOf(element, '[role="alert"]')).toBe(
      'The selected service is inactive and cannot be booked.',
    );
  });

  it('preselects the client from the link on their page', async () => {
    const { element, http, settle } = await open('/appointments/new?client_id=5');

    http.expectOne('/api/clients/5').flush({ data: testClient });
    await settle();

    expect(findInput(element, '#client_id').value).toBe('Jane Doe');
  });

  it('offers a retry when the form cannot be loaded', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create('/appointments/new');
    const element = routedElement(harness);

    http.expectOne((r) => r.url === '/api/services').flush(null, { status: 500, statusText: 'x' });
    harness.detectChanges();
    expect(textOf(element, 'app-empty-state')).toContain('The form could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    http.expectOne((r) => r.url === '/api/services').flush(pageOf([testService]));
    harness.detectChanges();
    expect(find(element, 'form')).toBeTruthy();
  });
});

describe('ReschedulePage', () => {
  async function open(appointment: Appointment = testAppointment) {
    const context = setup();
    const harness = await RouterTestingHarness.create('/appointments/12/reschedule');
    const element = routedElement(harness);

    context.http.expectOne('/api/appointments/12').flush({ data: appointment });
    harness.detectChanges();
    await harness.fixture.whenStable();

    const settle = async (): Promise<void> => {
      harness.detectChanges();
      await harness.fixture.whenStable();
    };

    return { ...context, harness, element, settle };
  }

  async function chooseDay(context: Awaited<ReturnType<typeof open>>) {
    await pickDay(context.element, bookableDay, context.settle);

    const slots = context.http.expectOne((r) => r.url === '/api/providers/3/availability');
    expect(slots.request.params.get('service_id')).toBe('7');
    slots.flush({ data: availability });
    await context.settle();
  }

  it('shows the appointment and moves it to the chosen time', async () => {
    const context = await open();
    const { http, element, harness, router, settle } = context;

    expect(textOf(element, 'dl')).toContain('Jane Doe');
    expect(textOf(element, 'dl')).toContain('Physiotherapy Session · 45 min');
    expect(textOf(element, 'dl')).toContain('Marcus Reed');
    expect(textOf(element, 'dl')).toContain('Jan 7, 2030, 9:00:00 AM (UTC)');

    await chooseDay(context);
    buttonLabelled(element, '9:15 AM').click();
    await settle();
    buttonLabelled(element, 'Reschedule').click();

    const request = http.expectOne('/api/appointments/12/reschedule');
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ starts_at: '2030-01-07T09:15:00+00:00' });
    request.flush({ data: testAppointment });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['The appointment was rescheduled.']);
    expect(router.url).toBe('/appointments');
  });

  it('asks for a time first', async () => {
    const { http, element, settle } = await open();

    buttonLabelled(element, 'Reschedule').click();
    await settle();

    expect(textOf(element, '.text-red-700')).toBe('Choose a time.');
    http.expectNone('/api/appointments/12/reschedule');
  });

  it('shows a time that was taken and lists the open ones again', async () => {
    const context = await open();
    const { http, element, settle } = context;

    await chooseDay(context);
    buttonLabelled(element, '9:00 AM').click();
    await settle();
    buttonLabelled(element, 'Reschedule').click();
    http.expectOne('/api/appointments/12/reschedule').flush(
      {
        message: 'The client already has an appointment at the requested time.',
        code: 'client_unavailable',
      },
      { status: 409, statusText: 'Conflict' },
    );
    await settle();

    expect(textOf(element, '[role="alert"]')).toContain('The client already has an appointment');
    http.expectOne((r) => r.url === '/api/providers/3/availability').flush({ data: availability });
  });

  it('turns away an appointment that can no longer be moved', async () => {
    const { router } = await open({
      ...testAppointment,
      status: 'completed',
      status_label: 'Completed',
    });

    expect(messages()).toEqual(['A completed appointment cannot be rescheduled.']);
    expect(router.url).toBe('/appointments');
  });

  it('leaves when the appointment no longer exists, and ignores bad ids', async () => {
    const { http, router } = setup();
    const harness = await RouterTestingHarness.create('/appointments/12/reschedule');

    http
      .expectOne('/api/appointments/12')
      .flush({ message: 'Not found.' }, { status: 404, statusText: 'Not Found' });
    await harness.fixture.whenStable();
    expect(messages()).toEqual(['This appointment no longer exists.']);
    expect(router.url).toBe('/appointments');

    await router.navigateByUrl('/appointments/abc/reschedule');
    await harness.fixture.whenStable();
    expect(router.url).toBe('/appointments');
    http.verify();
  });

  it('offers a retry when the appointment cannot be loaded', async () => {
    const { http } = setup();
    const harness = await RouterTestingHarness.create('/appointments/12/reschedule');
    const element = routedElement(harness);

    http.expectOne('/api/appointments/12').flush(null, { status: 500, statusText: 'x' });
    harness.detectChanges();
    buttonLabelled(element, 'Try again').click();
    http.expectOne('/api/appointments/12').flush({ data: testAppointment });
    harness.detectChanges();

    expect(textOf(element, 'dl')).toContain('Jane Doe');
  });
});
