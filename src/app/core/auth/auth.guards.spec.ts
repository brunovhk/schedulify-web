import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  CanActivateFn,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree,
} from '@angular/router';
import { NotificationService } from '../notifications/notification.service';
import { adminGuard, authGuard, guestGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { safeReturnUrl } from './return-url';

/**
 * Runs a guard with the router's own root snapshot and a router state for `url`, which is all
 * the guards read.
 */
function runGuard(guard: CanActivateFn, url: string): ReturnType<CanActivateFn> {
  const router = TestBed.inject(Router);
  const state = Object.assign(Object.create(RouterStateSnapshot.prototype) as RouterStateSnapshot, {
    url,
  });

  return TestBed.runInInjectionContext(() => guard(router.routerState.snapshot.root, state));
}

describe('auth guards', () => {
  const isAuthenticated = signal(false);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAuthenticated } }],
    });
  });

  function run(guard: CanActivateFn, url: string): string | boolean {
    const result = runGuard(guard, url);

    return result instanceof UrlTree ? result.toString() : result === true;
  }

  it('sends guests to the login page and remembers where they were going', () => {
    isAuthenticated.set(false);

    expect(run(authGuard, '/clients')).toBe('/login?returnUrl=%2Fclients');
    expect(run(guestGuard, '/login')).toBe(true);
  });

  it('keeps signed-in users away from the login page', () => {
    isAuthenticated.set(true);

    expect(run(authGuard, '/clients')).toBe(true);
    expect(run(guestGuard, '/login')).toBe('/dashboard');
  });
});

describe('adminGuard', () => {
  const isAdmin = signal(false);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), { provide: AuthService, useValue: { isAdmin } }],
    });
  });

  function run(): string | boolean {
    const result = runGuard(adminGuard, '/providers/new');

    return result instanceof UrlTree ? result.toString() : result === true;
  }

  it('lets administrators in', () => {
    isAdmin.set(true);

    expect(run()).toBe(true);
    expect(TestBed.inject(NotificationService).toasts()).toEqual([]);
  });

  it('sends everyone else to the dashboard and says why', () => {
    isAdmin.set(false);

    expect(run()).toBe('/dashboard');
    expect(
      TestBed.inject(NotificationService)
        .toasts()
        .map((toast) => toast.message),
    ).toEqual(['Only administrators can do that.']);
  });
});

describe('safeReturnUrl', () => {
  it('keeps in-app paths', () => {
    expect(safeReturnUrl('/clients?page=2')).toBe('/clients?page=2');
  });

  it.each([null, '', 'https://evil.test', '//evil.test', '/\\evil.test', '/login?returnUrl=/x'])(
    'falls back to the dashboard for %s',
    (url) => {
      expect(safeReturnUrl(url)).toBe('/dashboard');
    },
  );
});
