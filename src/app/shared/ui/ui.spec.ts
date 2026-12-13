import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, Validators } from '@angular/forms';
import { NotificationService } from '../../core/notifications/notification.service';
import { ConfirmDialog } from './confirm-dialog';
import { FieldError } from './field-error';
import { Pagination } from './pagination';
import { Skeleton } from './skeleton';
import { ToastContainer } from './toast-container';

function textOf(element: HTMLElement, selector: string): string {
  return element.querySelector(selector)?.textContent.trim() ?? '';
}

describe('Pagination', () => {
  async function render(meta: Partial<Record<string, number | null>>): Promise<HTMLElement> {
    const fixture = TestBed.createComponent(Pagination);
    fixture.componentRef.setInput('meta', {
      current_page: 2,
      from: 16,
      last_page: 3,
      per_page: 15,
      to: 30,
      total: 40,
      ...meta,
    });
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the range and the current page', async () => {
    const element = await render({});

    expect(textOf(element, 'p')).toBe('Showing 16–30 of 40');
    expect(element.textContent).toContain('Page 2 of 3');
  });

  it('emits the neighbouring pages', async () => {
    const fixture = TestBed.createComponent(Pagination);
    fixture.componentRef.setInput('meta', {
      current_page: 2,
      from: 16,
      last_page: 3,
      per_page: 15,
      to: 30,
      total: 40,
    });
    const pages: number[] = [];
    fixture.componentInstance.pageChange.subscribe((page) => pages.push(page));
    await fixture.whenStable();

    const [previous, next] = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('button'),
    );
    previous?.click();
    next?.click();

    expect(pages).toEqual([1, 3]);
  });

  it('disables the buttons at both ends', async () => {
    const first = await render({ current_page: 1 });
    expect(first.querySelectorAll('button')[0]?.disabled).toBe(true);

    const last = await render({ current_page: 3 });
    expect(last.querySelectorAll('button')[1]?.disabled).toBe(true);
  });

  it('says so when there are no results', async () => {
    const element = await render({ total: 0, from: null, to: null, current_page: 1, last_page: 1 });

    expect(textOf(element, 'p')).toBe('No results');
  });
});

describe('FieldError', () => {
  it('follows the state of its control', async () => {
    const control = new FormControl('', Validators.required);
    const fixture = TestBed.createComponent(FieldError);
    fixture.componentRef.setInput('control', control);
    fixture.componentRef.setInput('errorId', 'name-error');
    const element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    expect(textOf(element, '#name-error')).toBe('');

    control.markAsTouched();
    await fixture.whenStable();
    expect(textOf(element, '#name-error')).toBe('This field is required.');

    control.setValue('Ana');
    await fixture.whenStable();
    expect(textOf(element, '#name-error')).toBe('');
  });
});

describe('Skeleton', () => {
  it('renders the requested number of hidden bars', async () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.componentRef.setInput('count', 3);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelectorAll('[data-skeleton-row]')).toHaveLength(3);
    expect(element.querySelector('[data-skeleton-row]')).not.toBeNull();
    expect(element.querySelector('[aria-hidden="true"]')).not.toBeNull();
  });
});

describe('ToastContainer', () => {
  it('shows toasts with the right role and dismisses them', async () => {
    const fixture = TestBed.createComponent(ToastContainer);
    const notifications = TestBed.inject(NotificationService);
    const element = fixture.nativeElement as HTMLElement;
    notifications.success('Saved.');
    notifications.error('Failed.');
    await fixture.whenStable();

    expect(textOf(element, '[role="status"]')).toContain('Saved.');
    expect(textOf(element, '[role="alert"]')).toContain('Failed.');

    element.querySelector<HTMLButtonElement>('[role="alert"] button')?.click();
    await fixture.whenStable();
    expect(element.querySelector('[role="alert"]')).toBeNull();
  });
});

@Component({
  selector: 'app-host',
  imports: [ConfirmDialog],
  template: `
    <button id="opener" type="button" (click)="open.set(true)">Open</button>
    <app-confirm-dialog
      heading="Delete it?"
      message="This cannot be undone."
      confirmLabel="Delete"
      [open]="open()"
      [busy]="busy()"
      (confirmed)="confirmed = confirmed + 1"
      (cancelled)="cancelled = cancelled + 1; open.set(false)"
    />
  `,
})
class Host {
  readonly open = signal(false);
  readonly busy = signal(false);
  confirmed = 0;
  cancelled = 0;
}

describe('ConfirmDialog', () => {
  async function render(): Promise<{
    host: Host;
    element: HTMLElement;
    settle: () => Promise<void>;
  }> {
    const fixture = TestBed.createComponent(Host);
    const element = fixture.nativeElement as HTMLElement;
    document.body.append(element);
    await fixture.whenStable();
    return { host: fixture.componentInstance, element, settle: () => fixture.whenStable() };
  }

  function button(element: HTMLElement, label: string): HTMLButtonElement {
    const match = Array.from(element.querySelectorAll('button')).find(
      (b) => b.textContent.trim() === label,
    );
    if (!match) {
      throw new Error(`Missing button: ${label}`);
    }
    return match;
  }

  function press(key: string, shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, shiftKey, cancelable: true, bubbles: true });
    // Keys reach the dialog from the element that has focus, as in a browser.
    (document.activeElement ?? document).dispatchEvent(event);
    return event;
  }

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('renders nothing while closed', async () => {
    const { element } = await render();

    expect(element.querySelector('[role="alertdialog"]')).toBeNull();
  });

  it('ignores keys while it is closed', async () => {
    const { host } = await render();

    const event = press('Escape');

    expect(event.defaultPrevented).toBe(false);
    expect(host.cancelled).toBe(0);
  });

  it('is labelled and starts on the safe choice', async () => {
    const { host, element, settle } = await render();
    button(element, 'Open').focus();

    host.open.set(true);
    await settle();

    const dialog = element.querySelector('[role="alertdialog"]');
    expect(dialog?.getAttribute('aria-modal')).toBe('true');
    expect(textOf(element, '#confirm-dialog-title')).toBe('Delete it?');
    expect(document.activeElement?.textContent.trim()).toBe('Cancel');
  });

  it('confirms and cancels', async () => {
    const { host, element, settle } = await render();
    host.open.set(true);
    await settle();

    button(element, 'Delete').click();
    expect(host.confirmed).toBe(1);

    button(element, 'Cancel').click();
    expect(host.cancelled).toBe(1);
  });

  it('cancels with Escape or a click outside, and gives focus back', async () => {
    const { host, element, settle } = await render();
    const opener = element.querySelector<HTMLButtonElement>('#opener');
    opener?.focus();
    host.open.set(true);
    await settle();

    press('Escape');
    await settle();
    expect(host.cancelled).toBe(1);
    expect(document.activeElement).toBe(opener);

    host.open.set(true);
    await settle();
    element.querySelector<HTMLElement>('.fixed')?.click();
    expect(host.cancelled).toBe(2);
  });

  it('keeps Tab inside the dialog', async () => {
    const { host, element, settle } = await render();
    host.open.set(true);
    await settle();

    button(element, 'Delete').focus();
    expect(press('Tab').defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent.trim()).toBe('Cancel');

    expect(press('Tab', true).defaultPrevented).toBe(true);
    expect(document.activeElement?.textContent.trim()).toBe('Delete');
  });

  it('cannot be confirmed twice while busy', async () => {
    const { host, element, settle } = await render();
    host.open.set(true);
    host.busy.set(true);
    await settle();

    expect(button(element, 'Working…').disabled).toBe(true);
  });
});
