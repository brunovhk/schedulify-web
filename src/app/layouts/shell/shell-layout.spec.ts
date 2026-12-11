import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ShellLayout } from './shell-layout';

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
        provideRouter([{ path: 'dashboard', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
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

  it('signs out and opens the login page', () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    query('header button:not([aria-controls])').click();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/logout').flush(null);

    expect(navigate).toHaveBeenCalledWith(['/login']);
  });
});
