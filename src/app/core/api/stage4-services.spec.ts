import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { EMPTY_APPOINTMENT_QUERY } from '../../shared/models/appointment-query';
import { EMPTY_QUERY } from '../../shared/models/pagination.model';
import { pageOf, testAppointment, testClient } from '../../shared/models/testing';
import { AppointmentService } from './appointment.service';
import { ClientService } from './client.service';
import { ScheduleService } from './schedule.service';

function setup(): HttpTestingController {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });

  return TestBed.inject(HttpTestingController);
}

describe('ClientService', () => {
  it('searches and pages, and sends no status or related filter', () => {
    const http = setup();
    let page: unknown;

    TestBed.inject(ClientService)
      .fetch({ ...EMPTY_QUERY, page: 2, search: 'jane', isActive: true, relatedId: 9 })
      .subscribe((value) => {
        page = value;
      });

    const request = http.expectOne((r) => r.url === '/api/clients');
    expect(request.request.params.keys().sort()).toEqual(['page', 'search']);
    expect(request.request.params.get('search')).toBe('jane');
    request.flush(pageOf([testClient]));
    expect(page).toEqual(pageOf([testClient]));
  });

  it('reads, creates, updates (PATCH) and deletes clients', () => {
    const http = setup();
    const service = TestBed.inject(ClientService);
    const input = { name: 'Jane', email: 'jane@example.com', phone: null, notes: null };
    const results: unknown[] = [];

    service.get(5).subscribe((client) => results.push(client));
    http.expectOne('/api/clients/5').flush({ data: testClient });
    service.create(input).subscribe((client) => results.push(client));
    const created = http.expectOne('/api/clients');
    expect([created.request.method, created.request.body]).toEqual(['POST', input]);
    created.flush({ data: testClient });
    service.update(5, input).subscribe((client) => results.push(client));
    const updated = http.expectOne('/api/clients/5');
    expect(updated.request.method).toBe('PATCH');
    updated.flush({ data: testClient });
    service.delete(5).subscribe();
    const deleted = http.expectOne('/api/clients/5');
    expect(deleted.request.method).toBe('DELETE');
    deleted.flush(null, { status: 204, statusText: 'No Content' });

    expect(results).toEqual([testClient, testClient, testClient]);
    http.verify();
  });
});

describe('AppointmentService', () => {
  it('sends only the filters that are set', () => {
    const http = setup();

    TestBed.inject(AppointmentService).fetch(EMPTY_APPOINTMENT_QUERY).subscribe();
    expect(http.expectOne((r) => r.url === '/api/appointments').request.params.keys()).toEqual([
      'page',
    ]);

    TestBed.inject(AppointmentService)
      .fetch({
        page: 3,
        perPage: 10,
        date: '2030-01-07',
        providerId: 2,
        clientId: 5,
        status: 'confirmed',
      })
      .subscribe();
    const { params } = http.expectOne((r) => r.url === '/api/appointments').request;
    expect(Object.fromEntries(params.keys().map((key) => [key, params.get(key)]))).toEqual({
      page: '3',
      per_page: '10',
      date: '2030-01-07',
      provider_id: '2',
      client_id: '5',
      status: 'confirmed',
    });
    http.verify();
  });

  it('books, changes the status, reschedules and reads availability', () => {
    const http = setup();
    const service = TestBed.inject(AppointmentService);
    const booking = {
      provider_id: 3,
      service_id: 7,
      client_id: 5,
      starts_at: testAppointment.starts_at,
      notes: null,
    };
    const results: unknown[] = [];

    service.book(booking).subscribe((value) => results.push(value));
    const booked = http.expectOne('/api/appointments');
    expect([booked.request.method, booked.request.body]).toEqual(['POST', booking]);
    booked.flush({ data: testAppointment });

    service.updateStatus(12, 'confirmed').subscribe((value) => results.push(value));
    const status = http.expectOne('/api/appointments/12/status');
    expect([status.request.method, status.request.body]).toEqual([
      'PATCH',
      { status: 'confirmed' },
    ]);
    status.flush({ data: testAppointment });

    service.reschedule(12, '2030-01-08T10:00:00+00:00').subscribe((value) => results.push(value));
    const moved = http.expectOne('/api/appointments/12/reschedule');
    expect([moved.request.method, moved.request.body]).toEqual([
      'PATCH',
      { starts_at: '2030-01-08T10:00:00+00:00' },
    ]);
    moved.flush({ data: testAppointment });

    service.get(12).subscribe((value) => results.push(value));
    http.expectOne('/api/appointments/12').flush({ data: testAppointment });

    const availability = {
      provider_id: 3,
      service_id: 7,
      date: '2030-01-07',
      duration_minutes: 45,
      slots: [{ starts_at: '2030-01-07T09:00:00+00:00', ends_at: '2030-01-07T09:45:00+00:00' }],
    };
    service.availability(3, 7, '2030-01-07').subscribe((value) => results.push(value));
    const slots = http.expectOne((r) => r.url === '/api/providers/3/availability');
    expect(slots.request.params.get('date')).toBe('2030-01-07');
    expect(slots.request.params.get('service_id')).toBe('7');
    slots.flush({ data: availability });

    expect(results).toEqual([
      testAppointment,
      testAppointment,
      testAppointment,
      testAppointment,
      availability,
    ]);
    http.verify();
  });
});

describe('ScheduleService', () => {
  it('reads and replaces the weekly hours', () => {
    const http = setup();
    const service = TestBed.inject(ScheduleService);
    const day = {
      day_of_week: 1,
      start_time: '09:00',
      end_time: '17:00',
      break_start: '12:00',
      break_end: '13:00',
    };
    const results: unknown[] = [];

    service.get(3).subscribe((value) => results.push(value));
    http.expectOne('/api/providers/3/schedules').flush({ data: [] });

    service.replace(3, [day]).subscribe((value) => results.push(value));
    const replaced = http.expectOne('/api/providers/3/schedules');
    expect([replaced.request.method, replaced.request.body]).toEqual(['PUT', { schedules: [day] }]);
    replaced.flush({ data: [{ id: 1, day_name: 'Monday', ...day }] });

    expect(results).toEqual([[], [{ id: 1, day_name: 'Monday', ...day }]]);
    http.verify();
  });
});
