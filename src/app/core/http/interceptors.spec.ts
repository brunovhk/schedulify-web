import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { NotificationService } from '../notifications/notification.service';
import { credentialsInterceptor } from './credentials.interceptor';
import { errorInterceptor } from './error.interceptor';

describe('HTTP interceptors', () => {
  let client: HttpClient;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([credentialsInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    client = TestBed.inject(HttpClient);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  function fail(url: string, status: number, headers: Record<string, string> = {}): number {
    let received = 0;
    client.get(url).subscribe({ error: () => (received += 1) });
    http.expectOne(url).flush(null, { status, statusText: 'x', headers });

    return received;
  }

  it('sends credentials and asks for JSON on API requests only', () => {
    client.get('/api/clients').subscribe();
    client.get('/assets/data.json').subscribe();

    const api = http.expectOne('/api/clients').request;
    const asset = http.expectOne('/assets/data.json').request;

    expect(api.withCredentials).toBe(true);
    expect(api.headers.get('Accept')).toBe('application/json');
    expect(asset.withCredentials).toBe(false);
  });

  it('ends the session and opens the login page on 401', () => {
    const clearSession = vi.spyOn(TestBed.inject(AuthService), 'clearSession');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    expect(fail('/api/clients', 401)).toBe(1);
    expect(clearSession).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith(['/login'], { queryParams: { returnUrl: '/' } });
  });

  it('does not redirect when restoring the session answers 401', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate');

    fail('/api/auth/me', 401);

    expect(navigate).not.toHaveBeenCalled();
  });

  it.each([
    [403, {}, 'You do not have permission to perform this action.'],
    [429, { 'Retry-After': '30' }, 'Too many attempts. Try again in 30 seconds.'],
    [429, {}, 'Too many attempts. Try again later.'],
    [502, {}, 'The service is unavailable. Please try again in a moment.'],
    [422, {}, null],
  ])('reports status %i', (status, headers: Record<string, string>, message) => {
    expect(fail('/api/clients', status, headers)).toBe(1);
    const toasts = TestBed.inject(NotificationService).toasts();

    expect(toasts.map((toast) => toast.message)).toEqual(message === null ? [] : [message]);
  });
});
