import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ShellLayout } from './shell-layout';

describe('ShellLayout', () => {
  let fixture: ComponentFixture<ShellLayout>;
  let element: HTMLElement;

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
    return query('button').getAttribute('aria-expanded') === 'true';
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'dashboard', children: [] }])],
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
    await click('button');
    expect(isMenuOpen()).toBe(true);
    expect(query('nav').classList).not.toContain('hidden');

    await click('button');
    expect(isMenuOpen()).toBe(false);
  });

  it('closes the menu on Escape and returns focus to the toggle', async () => {
    document.body.append(element);
    await click('button');

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();

    expect(isMenuOpen()).toBe(false);
    expect(document.activeElement).toBe(query('button'));
    element.remove();
  });

  it('closes the menu when a navigation link is chosen', async () => {
    await click('button');
    await click('nav a');

    expect(isMenuOpen()).toBe(false);
  });
});
