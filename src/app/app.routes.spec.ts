import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AuthService } from './core/auth/auth.service';
import { testUser } from './core/auth/testing';

describe('routes', () => {
  const isAuthenticated = signal(true);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthService,
          useValue: {
            isAuthenticated,
            isAdmin: signal(true),
            user: signal(testUser),
            isLoading: signal(false),
          },
        },
      ],
    });
  });

  it.each(['/', '/dashboard', '/unknown-page', '/login'])(
    'shows the dashboard to signed-in users for %s',
    async (url) => {
      isAuthenticated.set(true);
      const harness = await RouterTestingHarness.create(url);

      expect(TestBed.inject(Router).url).toBe('/dashboard');
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Dashboard');
    },
  );

  it.each([
    ['/providers', 'Providers'],
    ['/services', 'Services'],
    ['/clients', 'Clients'],
    ['/appointments', 'Appointments'],
  ])('loads the %s feature on demand', async (url, heading) => {
    isAuthenticated.set(true);
    const harness = await RouterTestingHarness.create(url);

    expect(TestBed.inject(Router).url).toBe(url);
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent.trim()).toBe(heading);
  });

  it('asks guests to sign in', async () => {
    isAuthenticated.set(false);
    const harness = await RouterTestingHarness.create('/dashboard');

    expect(TestBed.inject(Router).url).toBe('/login?returnUrl=%2Fdashboard');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Sign in');
  });
});
