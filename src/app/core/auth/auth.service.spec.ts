import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService, HYDRATION_TIMEOUT_MS } from './auth.service';
import { testUser } from './testing';

describe('AuthService', () => {
  let auth: AuthService;
  let http: HttpTestingController;
  const credentials = { email: testUser.email, password: 'password' };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  function signIn(): void {
    auth.login(credentials).subscribe();
    http.expectOne('/api/auth/login').flush({ data: testUser });
  }

  it('stores the user after signing in', () => {
    auth.login(credentials).subscribe();
    expect(auth.isLoading()).toBe(true);

    const request = http.expectOne('/api/auth/login');
    expect(request.request.body).toEqual(credentials);
    request.flush({ data: testUser });

    expect(auth.user()).toEqual(testUser);
    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.isLoading()).toBe(false);
  });

  it.each([204, 502])('ends the session when logout answers %i', (status) => {
    signIn();

    auth.logout().subscribe();
    http.expectOne('/api/auth/logout').flush(null, { status, statusText: 'x' });

    expect(auth.isAuthenticated()).toBe(false);
  });

  it('knows whether the user is an administrator', () => {
    expect(auth.isAdmin()).toBe(false);

    signIn();
    expect(auth.isAdmin()).toBe(true);

    auth.clearSession();
    auth.login(credentials).subscribe();
    http.expectOne('/api/auth/login').flush({ data: { ...testUser, role: 'staff' } });
    expect(auth.isAdmin()).toBe(false);
  });

  it('restores the session', () => {
    auth.hydrate().subscribe();
    http.expectOne('/api/auth/me').flush({ data: testUser });

    expect(auth.user()).toEqual(testUser);
  });

  it('stays signed out without a session', () => {
    auth.hydrate().subscribe();
    http.expectOne('/api/auth/me').flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(auth.isAuthenticated()).toBe(false);
  });

  it('gives up restoring the session when the API does not answer', () => {
    vi.useFakeTimers();
    let completed = false;
    auth.hydrate().subscribe({ complete: () => (completed = true) });
    const request = http.expectOne('/api/auth/me');

    vi.advanceTimersByTime(HYDRATION_TIMEOUT_MS);

    expect(request.cancelled).toBe(true);
    expect(completed).toBe(true);
  });
});
