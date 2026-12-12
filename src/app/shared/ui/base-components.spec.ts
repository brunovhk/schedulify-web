import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { find } from '../testing/dom';
import { Avatar } from './avatar';
import { Badge } from './badge';
import { AppButton } from './button';
import { EmptyState } from './empty-state';
import { AppControl, FormField } from './form-field';
import { PageHeader } from './page-header';
import { Menu, MenuItem } from './menu';
import { AppSwitch } from './switch';
import { TABLE_DIRECTIVES } from './table';

@Component({
  selector: 'app-test-host',
  imports: [ReactiveFormsModule, FormField, AppControl],
  template: `
    <app-form-field label="Email" controlId="email" hint="Used to sign in" [control]="email">
      <input id="email" appControl type="email" [formControl]="email" />
    </app-form-field>
    <app-form-field label="Notes" controlId="notes" [optional]="true">
      <textarea id="notes" appControl></textarea>
    </app-form-field>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class FieldHost {
  readonly email = new FormControl('', { nonNullable: true, validators: [Validators.required] });
}

describe('FormField', () => {
  async function render(): Promise<{
    element: HTMLElement;
    host: FieldHost;
    settle: () => Promise<void>;
  }> {
    const fixture = TestBed.createComponent(FieldHost);
    await fixture.whenStable();
    return {
      element: fixture.nativeElement as HTMLElement,
      host: fixture.componentInstance,
      settle: () => fixture.whenStable(),
    };
  }

  it('targets the control with the label and links the hint and the message', async () => {
    const { element } = await render();

    expect(find(element, 'label').getAttribute('for')).toBe('email');
    expect(find(element, '#email').getAttribute('aria-describedby')).toBe('email-hint email-error');
    expect(find(element, '#email-hint').textContent.trim()).toBe('Used to sign in');
  });

  it('shows the message and marks the control invalid once it was touched', async () => {
    const { element, host, settle } = await render();

    expect(find(element, '#email').getAttribute('aria-invalid')).toBeNull();
    expect(find(element, '#email-error').textContent.trim()).toBe('');

    host.email.markAsTouched();
    await settle();

    expect(find(element, '#email-error').textContent.trim()).toBe('This field is required.');
    expect(find(element, '#email').getAttribute('aria-invalid')).toBe('true');
    expect(find(element, '#email').className).toContain('border-red-600');
  });

  it('labels optional fields and lets a textarea grow', async () => {
    const { element } = await render();

    expect(find(element, 'label[for=notes]').textContent).toContain('(optional)');
    expect(find(element, '#notes').className).toContain('min-h-24');
    expect(find(element, '#email').className).toContain('h-10');
  });
});

@Component({
  selector: 'app-button-host',
  imports: [AppButton],
  template: `
    <button appButton variant="danger" size="sm" [loading]="busy()">Delete</button>
    <a appButton variant="secondary" href="/somewhere">Somewhere</a>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ButtonHost {
  readonly busy = signal(false);
}

describe('AppButton', () => {
  it('styles buttons and links and reports a busy state', async () => {
    const fixture = TestBed.createComponent(ButtonHost);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(find(element, 'button').className).toContain('bg-red-700');
    expect(find(element, 'button').className).toContain('h-9');
    expect(find(element, 'a').className).toContain('border-slate-300');
    expect(find(element, 'button').getAttribute('aria-busy')).toBeNull();

    fixture.componentInstance.busy.set(true);
    await fixture.whenStable();

    expect(find(element, 'button').getAttribute('aria-busy')).toBe('true');
  });
});

describe('Avatar', () => {
  async function initials(name: string): Promise<string> {
    const fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('name', name);
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).textContent.trim();
  }

  it('uses the first and last name and skips titles', async () => {
    expect(await initials('Jadon Bartoletti')).toBe('JB');
    expect(await initials('Dr. Olivia Bennett')).toBe('OB');
    expect(await initials('Mr. Norris Reichert I')).toBe('NI');
    expect(await initials('Madonna')).toBe('M');
  });
});

describe('Badge', () => {
  it('renders its text with the tone colours', async () => {
    const fixture = TestBed.createComponent(Badge);
    fixture.componentRef.setInput('tone', 'danger');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(find(element, 'span').className).toContain('text-red-800');
  });
});

describe('PageHeader', () => {
  it('shows the heading, the description and a back link', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('heading', 'New appointment');
    fixture.componentRef.setInput('description', 'Pick a time.');
    fixture.componentRef.setInput('backLink', '/appointments');
    fixture.componentRef.setInput('backLabel', 'Back to appointments');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(find(element, 'h1').textContent.trim()).toBe('New appointment');
    expect(find(element, 'p').textContent.trim()).toBe('Pick a time.');
    expect(find(element, 'a').textContent.trim()).toBe('Back to appointments');
    expect(find(element, 'a').getAttribute('href')).toBe('/appointments');
  });

  it('shows no back link unless asked to', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(PageHeader);
    fixture.componentRef.setInput('heading', 'Providers');
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('a')).toBeNull();
  });
});

describe('EmptyState', () => {
  it('explains what is missing', async () => {
    const fixture = TestBed.createComponent(EmptyState);
    fixture.componentRef.setInput('heading', 'No clients yet');
    fixture.componentRef.setInput('description', 'Add the first one.');
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('No clients yet');
    expect(element.textContent).toContain('Add the first one.');
  });
});

@Component({
  selector: 'app-switch-host',
  imports: [AppSwitch],
  template: '<input id="active" type="checkbox" appSwitch />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class SwitchHost {}

describe('AppSwitch', () => {
  it('is a checkbox announced as a switch', async () => {
    const fixture = TestBed.createComponent(SwitchHost);
    await fixture.whenStable();
    const toggle = find(fixture.nativeElement as HTMLElement, '#active');

    expect(toggle.getAttribute('role')).toBe('switch');
    expect(toggle.className).toContain('appearance-none');
  });
});

@Component({
  selector: 'app-table-host',
  imports: [TABLE_DIRECTIVES],
  template: `
    <table appTable>
      <thead appTableHead>
        <tr>
          <th appHeadCell scope="col">Name</th>
        </tr>
      </thead>
      <tbody appTableBody>
        <tr appRow>
          <td appCell="Name">Jane</td>
          <td appActionsCell>x</td>
        </tr>
      </tbody>
    </table>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TableHost {}

describe('Responsive table', () => {
  it('labels every cell with its column and keeps the table roles', async () => {
    const fixture = TestBed.createComponent(TableHost);
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;

    expect(find(element, 'td').getAttribute('data-label')).toBe('Name');
    expect(find(element, 'table').getAttribute('role')).toBe('table');
    expect(find(element, 'tr[appRow]').getAttribute('role')).toBe('row');
    expect(find(element, 'th').getAttribute('role')).toBe('columnheader');
  });
});

@Component({
  selector: 'app-menu-host',
  imports: [Menu, MenuItem],
  template: `
    <app-menu label="Actions for Jane">
      <a appMenuItem href="/edit" aria-label="Edit Jane">Edit</a>
      <button appMenuItem type="button" tone="danger" (click)="deleted.set(true)">Delete</button>
    </app-menu>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class MenuHost {
  readonly deleted = signal(false);
}

describe('Menu', () => {
  async function open(): Promise<{
    trigger: HTMLButtonElement;
    host: MenuHost;
    settle: () => Promise<void>;
  }> {
    const fixture = TestBed.createComponent(MenuHost);
    await fixture.whenStable();
    const trigger = find(fixture.nativeElement as HTMLElement, 'button');
    if (!(trigger instanceof HTMLButtonElement)) {
      throw new Error('No trigger');
    }
    trigger.click();
    await fixture.whenStable();
    return { trigger, host: fixture.componentInstance, settle: () => fixture.whenStable() };
  }

  const items = (): HTMLElement[] =>
    Array.from(document.querySelectorAll<HTMLElement>('[role=menuitem]'));

  it('opens a menu of items and focuses the first one', async () => {
    const { trigger } = await open();

    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(items().map((item) => item.textContent.trim())).toEqual(['Edit', 'Delete']);
    expect(document.activeElement).toBe(items()[0]);
  });

  it('moves with the arrow keys, Home and End', async () => {
    await open();
    const menu = find(document.body, '[role=menu]');
    const press = (key: string): void => {
      menu.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    };

    press('ArrowDown');
    expect(document.activeElement).toBe(items()[1]);
    press('ArrowDown');
    expect(document.activeElement).toBe(items()[0]);
    press('End');
    expect(document.activeElement).toBe(items()[1]);
    press('Home');
    expect(document.activeElement).toBe(items()[0]);
    press('ArrowUp');
    expect(document.activeElement).toBe(items()[1]);
  });

  it('closes on Escape and returns the focus to the button', async () => {
    const { trigger, settle } = await open();

    find(document.body, '[role=menu]').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await settle();

    expect(document.querySelector('[role=menu]')).toBeNull();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger);
  });

  it('opens from the keyboard with the arrow keys on the button', async () => {
    const fixture = TestBed.createComponent(MenuHost);
    await fixture.whenStable();
    const trigger = find(fixture.nativeElement as HTMLElement, 'button');

    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await fixture.whenStable();
    expect(document.querySelector('[role=menu]')).toBeNull();

    const arrow = new KeyboardEvent('keydown', {
      key: 'ArrowDown',
      bubbles: true,
      cancelable: true,
    });
    trigger.dispatchEvent(arrow);
    await fixture.whenStable();

    expect(arrow.defaultPrevented).toBe(true);
    expect(document.querySelector('[role=menu]')).not.toBeNull();
  });

  it('closes when the page is clicked elsewhere, but not when the button is', async () => {
    const { trigger, settle } = await open();

    trigger.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(document.querySelector('[role=menu]')).toBeNull();

    trigger.click();
    await settle();
    expect(document.querySelector('[role=menu]')).not.toBeNull();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(document.querySelector('[role=menu]')).toBeNull();
  });

  it('closes on Tab without taking the focus back, so the tab order goes on', async () => {
    const { trigger, settle } = await open();

    find(document.body, '[role=menu]').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }),
    );
    await settle();

    expect(document.querySelector('[role=menu]')).toBeNull();
    expect(document.activeElement).not.toBe(trigger);
  });

  it('runs the chosen action and closes', async () => {
    const { host, settle } = await open();

    items()[1]?.click();
    await settle();

    expect(host.deleted()).toBe(true);
    expect(document.querySelector('[role=menu]')).toBeNull();
  });
});
