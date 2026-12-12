import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { dayFromToday } from '../../shared/formatters';
import { Appointment } from '../../shared/models/appointment.model';
import { pageOf, testAppointment } from '../../shared/models/testing';
import { buttonLabelled, find, textOf } from '../../shared/testing/dom';
import { DashboardPage } from './dashboard-page';

const at = (id: number, status: Appointment['status'], time: string): Appointment => ({
  ...testAppointment,
  id,
  status,
  status_label: status,
  starts_at: `${dayFromToday()}T${time}:00+00:00`,
});

async function open() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const http = TestBed.inject(HttpTestingController);
  const fixture = TestBed.createComponent(DashboardPage);
  const element = fixture.nativeElement as HTMLElement;
  await fixture.whenStable();

  const settle = () => fixture.whenStable();
  const forDay = (offset: number) =>
    http.expectOne(
      (r) => r.url === '/api/appointments' && r.params.get('date') === dayFromToday(offset),
    );
  const counts = {
    awaiting: () => http.expectOne((r) => r.params.get('status') === 'scheduled'),
    providers: () => http.expectOne((r) => r.url === '/api/providers'),
    services: () => http.expectOne((r) => r.url === '/api/services'),
    clients: () => http.expectOne((r) => r.url === '/api/clients'),
  };

  return { http, element, settle, forDay, counts };
}

describe('DashboardPage', () => {
  it('keeps the page heading', async () => {
    const { element } = await open();

    expect(find(element, 'h1').textContent).toBe('Dashboard');
  });

  it('shows placeholders of the final size until the numbers arrive', async () => {
    const { element } = await open();

    expect(element.querySelectorAll('app-stat-card[aria-busy="true"]')).toHaveLength(5);
    expect(element.querySelectorAll('app-schedule-panel[aria-busy="true"]')).toHaveLength(2);
    expect(element.querySelectorAll('[data-skeleton-row]').length).toBeGreaterThan(0);
  });

  it('shows the numbers and the schedules of today and tomorrow', async () => {
    const { element, settle, forDay, counts } = await open();

    forDay(0).flush(
      pageOf([
        at(1, 'completed', '09:00'),
        at(2, 'confirmed', '10:00'),
        at(3, 'cancelled', '11:00'),
      ]),
    );
    forDay(1).flush(
      pageOf([{ ...at(4, 'scheduled', '09:30'), starts_at: `${dayFromToday(1)}T09:30:00+00:00` }]),
    );
    counts.awaiting().flush(pageOf([], { total: 24 }));
    counts.providers().flush(pageOf([], { total: 5 }));
    counts.services().flush(pageOf([], { total: 6 }));
    counts.clients().flush(pageOf([], { total: 30 }));
    await settle();

    const stats = textOf(element, 'section[aria-label="Key numbers"]');
    expect(stats).toContain('24');
    expect(stats).toContain('30');
    // Today: three appointments, one cancelled, so two count.
    expect(textOf(element, 'app-stat-card')).toContain('2');
    expect(stats).toContain('1 confirmed');
    expect(element.querySelectorAll('app-schedule-panel')[0]?.querySelectorAll('li')).toHaveLength(
      3,
    );
    expect(textOf(element, 'app-schedule-panel')).toContain('Jane Doe');
    expect(element.querySelectorAll('[aria-busy="true"]')).toHaveLength(0);
  });

  it('links each number to the list it was counted from', async () => {
    const { element, settle, forDay, counts } = await open();

    forDay(0).flush(pageOf([]));
    forDay(1).flush(pageOf([]));
    counts.awaiting().flush(pageOf([], { total: 1 }));
    counts.providers().flush(pageOf([], { total: 1 }));
    counts.services().flush(pageOf([], { total: 1 }));
    counts.clients().flush(pageOf([], { total: 1 }));
    await settle();

    const hrefs = Array.from(element.querySelectorAll('app-stat-card a')).map((link) =>
      link.getAttribute('href'),
    );
    expect(hrefs).toEqual([
      `/appointments?date=${dayFromToday()}`,
      '/appointments?status=scheduled',
      '/providers?is_active=true',
      '/services?is_active=true',
      '/clients',
    ]);
  });

  it('says so when a day has nothing booked', async () => {
    const { element, settle, forDay, counts } = await open();

    forDay(0).flush(pageOf([]));
    forDay(1).flush(pageOf([]));
    counts.awaiting().flush(pageOf([], { total: 0 }));
    counts.providers().flush(pageOf([], { total: 0 }));
    counts.services().flush(pageOf([], { total: 0 }));
    counts.clients().flush(pageOf([], { total: 0 }));
    await settle();

    expect(textOf(element, 'app-schedule-panel')).toContain('No appointments today');
    expect(element.textContent).toContain('Nothing booked for tomorrow');
    expect(element.textContent).toContain('Nothing booked yet');
  });

  it('keeps the rest of the page when a request fails, and retries only that one', async () => {
    const { http, element, settle, forDay, counts } = await open();

    forDay(0).flush(null, { status: 500, statusText: 'Server Error' });
    forDay(1).flush(pageOf([at(4, 'scheduled', '09:30')]));
    counts.awaiting().flush(pageOf([], { total: 24 }));
    counts.providers().flush(pageOf([], { total: 5 }));
    counts.services().flush(null, { status: 500, statusText: 'Server Error' });
    counts.clients().flush(pageOf([], { total: 30 }));
    await settle();

    expect(textOf(element, 'section[aria-label="Key numbers"]')).toContain('24');
    expect(textOf(element, 'section[aria-label="Key numbers"]')).toContain('Could not load');
    expect(element.textContent).toContain('The today schedule could not be loaded.');
    expect(textOf(element, 'app-schedule-panel:nth-of-type(2)')).toContain('Jane Doe');

    find(element, 'button[aria-label="Try loading active services again"]').click();
    await settle();
    http.expectOne((r) => r.url === '/api/services').flush(pageOf([], { total: 6 }));
    await settle();
    expect(textOf(element, 'section[aria-label="Key numbers"]')).toContain('6');

    buttonLabelled(element, 'Try again').click();
    http.expectOne((r) => r.params.get('date') === dayFromToday()).flush(pageOf([]));
    await settle();
    expect(element.textContent).toContain('No appointments today');
  });

  it('offers the two things people do first', async () => {
    const { element } = await open();

    expect(find(element, 'a[href="/clients/new"]').textContent).toContain('New client');
    expect(find(element, 'a[href="/appointments/new"]').textContent).toContain('Book appointment');
  });
});
