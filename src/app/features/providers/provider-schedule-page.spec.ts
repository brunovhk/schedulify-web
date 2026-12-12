import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { ProviderSchedule } from '../../shared/models/schedule.model';
import { testProvider } from '../../shared/models/testing';
import {
  buttonLabelled,
  find,
  findInput,
  routedElement,
  textOf,
  typeInto,
} from '../../shared/testing/dom';
import { ProviderSchedulePage } from './provider-schedule-page';

const isAdmin = signal(true);

function monday(overrides: Partial<ProviderSchedule> = {}): ProviderSchedule {
  return {
    id: 1,
    day_of_week: 1,
    day_name: 'Monday',
    start_time: '08:00',
    end_time: '16:00',
    break_start: '12:00',
    break_end: '13:00',
    ...overrides,
  };
}

async function open(schedule: readonly ProviderSchedule[] = [monday()]) {
  isAdmin.set(true);
  TestBed.configureTestingModule({
    providers: [
      provideRouter([
        { path: 'providers', children: [] },
        { path: 'providers/:id/schedule', component: ProviderSchedulePage },
      ]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: AuthService, useValue: { isAdmin } },
    ],
  });

  const http = TestBed.inject(HttpTestingController);
  const harness = await RouterTestingHarness.create('/providers/3/schedule');

  http.expectOne('/api/providers/3').flush({ data: testProvider });
  http.expectOne('/api/providers/3/schedules').flush({ data: schedule });
  harness.detectChanges();
  await harness.fixture.whenStable();

  return { http, harness, element: routedElement(harness), router: TestBed.inject(Router) };
}

const messages = (): string[] =>
  TestBed.inject(NotificationService)
    .toasts()
    .map((toast) => toast.message);

describe('ProviderSchedulePage', () => {
  it('shows the weekly hours, with the other days off', async () => {
    const { element } = await open();

    expect(textOf(element, 'h1')).toBe('Working hours · Marcus Reed');
    expect(findInput(element, '#day-1').checked).toBe(true);
    expect(findInput(element, '#day-1-start').value).toBe('08:00');
    expect(findInput(element, '#day-1-end').value).toBe('16:00');
    expect(findInput(element, '#day-1-break-start').value).toBe('12:00');
    expect(findInput(element, '#day-1-break-end').value).toBe('13:00');
    expect(findInput(element, '#day-2').checked).toBe(false);
    expect(element.querySelector('#day-2-start')).toBeNull();
    expect(element.querySelectorAll('li')).toHaveLength(7);
  });

  it('saves only the days that are on, in weekday order', async () => {
    const { http, harness, element } = await open();

    findInput(element, '#day-3').click();
    harness.detectChanges();
    typeInto(element, '#day-3-end', '14:30');
    buttonLabelled(element, 'Save').click();

    const request = http.expectOne('/api/providers/3/schedules');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({
      schedules: [
        {
          day_of_week: 1,
          start_time: '08:00',
          end_time: '16:00',
          break_start: '12:00',
          break_end: '13:00',
        },
        {
          day_of_week: 3,
          start_time: '09:00',
          end_time: '14:30',
          break_start: null,
          break_end: null,
        },
      ],
    });
    request.flush({
      data: [
        monday(),
        monday({
          id: 2,
          day_of_week: 3,
          day_name: 'Wednesday',
          end_time: '14:30',
          break_start: null,
          break_end: null,
          start_time: '09:00',
        }),
      ],
    });
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['Working hours were saved.']);
  });

  it('can clear the whole week', async () => {
    const { http, element } = await open();

    findInput(element, '#day-1').click();
    buttonLabelled(element, 'Save').click();

    const request = http.expectOne('/api/providers/3/schedules');
    expect(request.request.body).toEqual({ schedules: [] });
    request.flush({ data: [] });
  });

  it('checks the hours before calling the API', async () => {
    const { http, harness, element } = await open();

    typeInto(element, '#day-1-end', '07:00');
    buttonLabelled(element, 'Save').click();
    await harness.fixture.whenStable();

    expect(textOf(element, '#day-1-error')).toBe('The end time must be after the start time.');
    http.expectNone('/api/providers/3/schedules');
  });

  it('puts a server message on the weekday it belongs to', async () => {
    const { http, harness, element } = await open([monday(), monday({ id: 2, day_of_week: 3 })]);

    buttonLabelled(element, 'Save').click();
    http.expectOne('/api/providers/3/schedules').flush(
      {
        errors: { 'schedules.1.break_end': ['The break must end before the working day ends.'] },
      },
      { status: 422, statusText: 'Unprocessable Content' },
    );
    harness.detectChanges();
    await harness.fixture.whenStable();

    // The second submitted day is Wednesday, not the second weekday of the form.
    expect(textOf(element, '#day-3-error')).toBe('The break must end before the working day ends.');
    expect(textOf(element, '#day-1-error')).toBe('');
  });

  it('shows a schedule conflict as a message for the whole form', async () => {
    const { http, harness, element } = await open();

    buttonLabelled(element, 'Save').click();
    http.expectOne('/api/providers/3/schedules').flush(
      {
        message: 'The new working hours leave 2 upcoming appointment(s) outside the schedule.',
        code: 'schedule_conflict',
      },
      { status: 409, statusText: 'Conflict' },
    );
    harness.detectChanges();

    expect(textOf(element, '[role="alert"]')).toContain('leave 2 upcoming appointment(s)');
  });

  it('is read-only for staff', async () => {
    isAdmin.set(false);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'providers/:id/schedule', component: ProviderSchedulePage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isAdmin } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/providers/3/schedule');
    const element = routedElement(harness);

    http.expectOne('/api/providers/3').flush({ data: testProvider });
    http.expectOne('/api/providers/3/schedules').flush({ data: [monday()] });
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(findInput(element, '#day-1').disabled).toBe(true);
    expect(findInput(element, '#day-1-start').disabled).toBe(true);
    expect(element.textContent).toContain('Only administrators can change them.');
    expect(element.querySelector('button[type="submit"]')).toBeNull();
  });

  it('leaves when the provider no longer exists', async () => {
    isAdmin.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'providers', children: [] },
          { path: 'providers/:id/schedule', component: ProviderSchedulePage },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isAdmin } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/providers/3/schedule');

    http
      .expectOne('/api/providers/3')
      .flush({ message: 'Not found.' }, { status: 404, statusText: 'Not Found' });
    expect(http.expectOne('/api/providers/3/schedules').cancelled).toBe(true);
    await harness.fixture.whenStable();

    expect(messages()).toEqual(['This provider no longer exists.']);
    expect(TestBed.inject(Router).url).toBe('/providers');
  });

  it('offers a retry when loading fails', async () => {
    isAdmin.set(true);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'providers/:id/schedule', component: ProviderSchedulePage }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: { isAdmin } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const harness = await RouterTestingHarness.create('/providers/3/schedule');
    const element = routedElement(harness);

    http.expectOne('/api/providers/3').flush(null, { status: 500, statusText: 'x' });
    expect(http.expectOne('/api/providers/3/schedules').cancelled).toBe(true);
    harness.detectChanges();
    expect(textOf(element, 'app-empty-state')).toContain('The working hours could not be loaded.');

    buttonLabelled(element, 'Try again').click();
    http.expectOne('/api/providers/3').flush({ data: testProvider });
    http.expectOne('/api/providers/3/schedules').flush({ data: [monday()] });
    harness.detectChanges();
    expect(find(element, 'form')).toBeTruthy();
  });
});
