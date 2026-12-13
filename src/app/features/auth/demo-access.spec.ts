import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DemoAccess } from './demo-access';
import { DEMO_ACCOUNTS, DemoAccount } from './demo-accounts';

describe('DemoAccess', () => {
  let fixture: ComponentFixture<DemoAccess>;
  let element: HTMLElement;

  beforeEach(async () => {
    fixture = TestBed.createComponent(DemoAccess);
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  });

  function buttons(): HTMLButtonElement[] {
    return Array.from(element.querySelectorAll('button'));
  }

  it('lists every demo account with its email and password', () => {
    const text = element.textContent;

    expect(element.querySelector('h2')?.textContent.trim()).toBe('Try the demo');
    for (const account of DEMO_ACCOUNTS) {
      expect(text).toContain(account.role);
      expect(text).toContain(account.email);
      expect(text).toContain(account.password);
    }
  });

  it('offers a labelled button per account', () => {
    expect(buttons().map((button) => button.getAttribute('aria-label'))).toEqual([
      'Fill in the administrator account',
      'Fill in the staff account',
    ]);
  });

  it('says which account was picked', () => {
    const picked: DemoAccount[] = [];
    fixture.componentInstance.picked.subscribe((account) => picked.push(account));

    buttons()[1]?.click();

    expect(picked).toEqual([DEMO_ACCOUNTS[1]]);
  });
});
