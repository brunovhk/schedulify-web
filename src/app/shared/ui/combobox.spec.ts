import { ChangeDetectionStrategy, Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { find, findInput } from '../testing/dom';
import { Combobox, ComboboxOption, ComboboxSearch, searchIn } from './combobox';

const OPTIONS: readonly ComboboxOption[] = [
  { id: 1, label: 'Jadon Bartoletti', detail: 'jadon@example.org' },
  { id: 2, label: 'Jada Hegmann', detail: 'jada@example.net' },
  { id: 3, label: 'Rosie Hills', detail: 'rosie@example.com' },
];

@Component({
  selector: 'app-combobox-host',
  imports: [ReactiveFormsModule, Combobox],
  template: `
    <app-combobox
      inputId="client"
      placeholder="All clients"
      [debounceMs]="0"
      [search]="search"
      [lookup]="lookup"
      [formControl]="control"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly control = new FormControl<number | null>(null);
  search: ComboboxSearch = searchIn(() => OPTIONS);
  lookup = (id: number) => of(OPTIONS.find((option) => option.id === id) ?? null);
}

const later = (): Promise<void> =>
  new Promise((resolve) => {
    setTimeout(resolve, 20);
  });

describe('Combobox', () => {
  let fixture: ComponentFixture<Host>;
  let element: HTMLElement;

  const field = (): HTMLInputElement => findInput(element, '#client');
  const optionTexts = (): string[] =>
    Array.from(document.querySelectorAll('[role=option] .font-medium')).map((label) =>
      label.textContent.trim(),
    );

  async function settle(): Promise<void> {
    await later();
    await fixture.whenStable();
  }

  async function type(text: string): Promise<void> {
    field().value = text;
    field().dispatchEvent(new Event('input'));
    await settle();
  }

  async function press(key: string): Promise<void> {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await settle();
  }

  async function create(search?: ComboboxSearch): Promise<void> {
    fixture = TestBed.createComponent(Host);
    if (search) {
      fixture.componentInstance.search = search;
    }
    element = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
  }

  it('is a combobox that opens a list of suggestions', async () => {
    await create();

    expect(field().getAttribute('role')).toBe('combobox');
    expect(field().getAttribute('aria-expanded')).toBe('false');

    field().dispatchEvent(new Event('focus'));
    await settle();

    expect(field().getAttribute('aria-expanded')).toBe('true');
    expect(find(document.body, '[role=listbox]').id).toBe(field().getAttribute('aria-controls'));
    expect(optionTexts()).toEqual(['Jadon Bartoletti', 'Jada Hegmann', 'Rosie Hills']);
  });

  it('filters while typing and selects with Enter', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();

    await type('jada');
    expect(optionTexts()).toEqual(['Jada Hegmann']);

    await press('Enter');

    expect(fixture.componentInstance.control.value).toBe(2);
    expect(field().value).toBe('Jada Hegmann');
    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  it('moves through the options with the arrow keys', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();

    const active = (): string | null => field().getAttribute('aria-activedescendant');
    const first = document.querySelectorAll('[role=option]')[0]?.id;
    expect(active()).toBe(first);

    await press('ArrowDown');
    expect(active()).toBe(document.querySelectorAll('[role=option]')[1]?.id);

    await press('ArrowUp');
    await press('ArrowUp');
    expect(active()).toBe(document.querySelectorAll('[role=option]')[2]?.id);

    await press('Enter');
    expect(fixture.componentInstance.control.value).toBe(3);
  });

  it('chooses an option with the mouse', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();

    document.querySelectorAll<HTMLElement>('[role=option]')[2]?.click();
    await settle();

    expect(fixture.componentInstance.control.value).toBe(3);
    expect(field().value).toBe('Rosie Hills');
  });

  it('opens with the keyboard when it is closed and focused', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();
    await press('Escape');
    expect(field().getAttribute('aria-expanded')).toBe('false');

    await press('ArrowUp');

    expect(field().getAttribute('aria-expanded')).toBe('true');
  });

  it('highlights the option under the mouse and opens on a click in the field', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();
    await press('Escape');

    field().click();
    await settle();
    expect(field().getAttribute('aria-expanded')).toBe('true');

    const options = document.querySelectorAll<HTMLElement>('[role=option]');
    options[1]?.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    await settle();

    expect(field().getAttribute('aria-activedescendant')).toBe(options[1]?.id);
    expect(options[1]?.getAttribute('aria-selected')).toBe('false');
  });

  it('closes when the user leaves the field and marks it as touched', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();
    expect(fixture.componentInstance.control.touched).toBe(false);

    field().dispatchEvent(new Event('blur'));
    await settle();

    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(fixture.componentInstance.control.touched).toBe(true);
  });

  it('closes when the page is clicked elsewhere', async () => {
    await create();
    field().dispatchEvent(new Event('focus'));
    await settle();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();

    expect(field().getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape and puts the chosen label back', async () => {
    await create();
    fixture.componentInstance.control.setValue(1);
    await settle();
    field().dispatchEvent(new Event('focus'));
    await settle();
    await type('zzz');
    expect(field().value).toBe('zzz');
    expect(document.querySelector('[role=listbox]')?.textContent).toContain('No matches');

    await press('Escape');

    expect(field().getAttribute('aria-expanded')).toBe('false');
    expect(field().value).toBe('Jadon Bartoletti');
    expect(fixture.componentInstance.control.value).toBe(1);
  });

  it('shows the label of a value set from outside, looking it up when needed', async () => {
    await create();

    fixture.componentInstance.control.setValue(3);
    await settle();

    expect(field().value).toBe('Rosie Hills');
  });

  it('clears the selection', async () => {
    await create();
    fixture.componentInstance.control.setValue(2);
    await settle();

    find(element, 'button[aria-label="Clear selection"]').click();
    await settle();

    expect(fixture.componentInstance.control.value).toBeNull();
    expect(field().value).toBe('');
  });

  it('says so when the suggestions cannot be loaded', async () => {
    await create(() => throwError(() => new Error('offline')));
    field().dispatchEvent(new Event('focus'));
    await settle();

    expect(document.querySelector('[role=listbox]')?.textContent).toContain(
      'The suggestions could not be loaded.',
    );
  });

  it('can be disabled', async () => {
    await create();
    fixture.componentInstance.control.disable();
    await settle();

    expect(field().disabled).toBe(true);
  });
});
