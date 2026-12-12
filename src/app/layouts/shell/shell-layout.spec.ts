import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ShellLayout } from './shell-layout';

@Component({ selector: 'app-page-one', template: '<h1>Page one</h1>' })
class PageOne {}

@Component({ selector: 'app-page-two', template: '<h1>Page two</h1>' })
class PageTwo {}

describe('ShellLayout', () => {
  let fixture: ComponentFixture<ShellLayout>;
  let element: HTMLElement;
  const toggle = 'button[aria-controls]';

  function query(selector: string): HTMLElement {
    const match = element.querySelector<HTMLElement>(selector);
    if (!match) {
      throw new Error(`Missing element: ${selector}`);
    }
    return match;
  }

  async function click(selector: string): Promise<void> {
    query(selector).click();
    await fixture.whenStable();
  }

  function isMenuOpen(): boolean {
    return query(toggle).getAttribute('aria-expanded') === 'true';
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'dashboard', children: [] },
          { path: 'one', title: 'One · Schedulify', component: PageOne },
          { path: 'two', title: 'Two · Schedulify', component: PageTwo },
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    TestBed.inject(AuthService)
      .login({ email: 'jane@example.com', password: 'secret' })
      .subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/auth/login')
      .flush({
        data: {
          id: 1,
          name: 'Jane Doe',
          email: 'jane@example.com',
          role: 'admin',
          created_at: null,
          updated_at: null,
        },
      });
    fixture = TestBed.createComponent(ShellLayout);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  it('starts with the mobile menu closed', () => {
    expect(isMenuOpen()).toBe(false);
    expect(query('nav').classList).toContain('hidden');
  });

  it('toggles the mobile menu', async () => {
    await click(toggle);
    expect(isMenuOpen()).toBe(true);
    expect(query('nav').classList).not.toContain('hidden');

    await click(toggle);
    expect(isMenuOpen()).toBe(false);
  });

  it('closes the menu on Escape and returns focus to the toggle', async () => {
    document.body.append(element);
    await click(toggle);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(query(toggle));
    element.remove();
  });

  it('closes the menu when a navigation link is chosen', async () => {
    await click(toggle);
    await click('nav a');

    expect(isMenuOpen()).toBe(false);
  });

  it('shows who is signed in', () => {
    expect(query('header').textContent).toContain('Jane Doe');
    expect(query('header').textContent).toContain('Administrator');
  });

  it('marks the current page in the navigation', async () => {
    await TestBed.inject(Router).navigateByUrl('/dashboard');
    await fixture.whenStable();

    expect(query('nav a[aria-current=page]').textContent.trim()).toBe('Dashboard');
  });

  it('signs out from the account menu and opens the login page', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    await click('header button[aria-haspopup=menu]');
    const signOut = Array.from(document.querySelectorAll<HTMLElement>('[role=menuitem]')).find(
      (item) => item.textContent.trim() === 'Sign out',
    );
    signOut?.click();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/logout').flush(null);

    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  describe('focus and announcements', () => {
    beforeEach(() => {
      document.body.append(element);
    });

    afterEach(() => {
      element.remove();
    });

    async function go(url: string): Promise<void> {
      await TestBed.inject(Router).navigateByUrl(url);
      await fixture.whenStable();
    }

    it('offers a link that skips the navigation and focuses the content', async () => {
      const skip = query('a[href="#main"]');
      expect(skip.textContent.trim()).toBe('Skip to content');

      await click('a[href="#main"]');

      expect(document.activeElement).toBe(query('main'));
    });

    it('moves the focus to the heading of the new page and announces its title', async () => {
      await go('/one');
      await go('/two');

      expect(document.activeElement).toBe(query('main h1'));
      expect(query('[role=status]').textContent).toBe('Two · Schedulify');
    });

    it('leaves the focus alone on the first page and when only the filters change', async () => {
      await go('/one');
      expect(document.activeElement).not.toBe(query('main h1'));
      expect(query('[role=status]').textContent).toBe('');

      query(toggle).focus();
      await go('/one?page=2');

      expect(document.activeElement).toBe(query(toggle));
      expect(query('[role=status]').textContent).toBe('');
    });
  });
});
