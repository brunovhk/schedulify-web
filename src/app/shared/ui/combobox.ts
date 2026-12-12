import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Observable, catchError, debounce, filter, map, of, switchMap, tap, timer } from 'rxjs';
import { Avatar } from './avatar';
import { AppControl } from './form-field';
import { AppIcon } from './icon';

export interface ComboboxOption {
  readonly id: number;
  readonly label: string;
  /** A second, quieter line such as an email address. */
  readonly detail?: string | null;
}

/** Finds the options for what the user typed; an empty term asks for the default suggestions. */
export type ComboboxSearch = (term: string) => Observable<readonly ComboboxOption[]>;

/** Resolves the label of a value that was set from outside (for example from the URL). */
export type ComboboxLookup = (id: number) => Observable<ComboboxOption | null>;

/** A search over options that are already in memory. */
export function searchIn(options: () => readonly ComboboxOption[]): ComboboxSearch {
  return (term) => {
    const needle = term.trim().toLowerCase();

    return of(
      needle === ''
        ? options()
        : options().filter((option) =>
            `${option.label} ${option.detail ?? ''}`.toLowerCase().includes(needle),
          ),
    );
  };
}

const POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 6 },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -6 },
];

let nextId = 0;

/**
 * A text field with a list of suggestions that replaces a long `<select>`. The value is the `id` of
 * the chosen option (or `null`), so it works with `formControl` and `ngModel`. It follows the ARIA
 * combobox pattern with a listbox popup: the focus stays in the input and the arrow keys move
 * through the options.
 */
@Component({
  selector: 'app-combobox',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, AppControl, AppIcon, Avatar],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => Combobox), multi: true }],
  host: { class: 'block' },
  template: `
    <div class="relative" cdkOverlayOrigin #origin="cdkOverlayOrigin">
      <span class="pointer-events-none absolute inset-y-0 left-3 flex items-center text-slate-500">
        <app-icon name="search" size="1rem" />
      </span>
      <input
        #field
        appControl
        type="text"
        role="combobox"
        autocomplete="off"
        spellcheck="false"
        class="pr-16 pl-9"
        aria-autocomplete="list"
        [id]="inputId()"
        [attr.aria-expanded]="isOpen()"
        [attr.aria-controls]="listId"
        [attr.aria-activedescendant]="activeOptionId()"
        [placeholder]="placeholder()"
        [disabled]="isDisabled()"
        [value]="text()"
        (input)="onInput(field.value)"
        (focus)="open()"
        (click)="open()"
        (keydown)="onKeydown($event)"
        (blur)="onBlur()"
      />
      <span class="absolute inset-y-0 right-1 flex items-center gap-0.5">
        @if (selected() !== null && !isDisabled()) {
          <button
            type="button"
            tabindex="-1"
            class="inline-flex size-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            aria-label="Clear selection"
            (mousedown)="$event.preventDefault()"
            (click)="clear()"
          >
            <app-icon name="x" size="1rem" />
          </button>
        }
        <span class="pointer-events-none flex size-8 items-center justify-center text-slate-500">
          <app-icon name="chevronDown" size="1rem" />
        </span>
      </span>
    </div>

    <span class="sr-only" role="status">{{ announcement() }}</span>

    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="isOpen()"
      [cdkConnectedOverlayPositions]="positions"
      [cdkConnectedOverlayMinWidth]="width()"
      (detach)="close()"
      (overlayOutsideClick)="onOutsideClick($event)"
    >
      <ul
        role="listbox"
        class="max-h-64 overflow-auto rounded-card border border-slate-200 bg-white p-1 shadow-lg"
        [id]="listId"
        [attr.aria-label]="placeholder()"
      >
        @for (option of results(); track option.id; let index = $index) {
          <li
            role="option"
            tabindex="-1"
            class="flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2"
            [id]="optionId(index)"
            [class]="index === activeIndex() ? 'bg-brand-50' : 'hover:bg-slate-50'"
            [attr.aria-selected]="option.id === value()"
            (mousedown)="$event.preventDefault()"
            (mousemove)="activeIndex.set(index)"
            (click)="choose(option)"
            (keydown.enter)="choose(option)"
          >
            @if (avatars()) {
              <app-avatar [name]="option.label" size="sm" />
            }
            <span class="min-w-0 flex-1">
              <span class="block truncate text-sm font-medium text-slate-900">{{
                option.label
              }}</span>
              @if (option.detail; as detail) {
                <span class="block truncate text-xs text-slate-600">{{ detail }}</span>
              }
            </span>
            @if (option.id === value()) {
              <app-icon name="check" size="1rem" class="text-brand-700" />
            }
          </li>
        } @empty {
          <li role="presentation" class="px-3 py-3 text-sm text-slate-600">
            @switch (status()) {
              @case ('loading') {
                Searching…
              }
              @case ('error') {
                The suggestions could not be loaded.
              }
              @default {
                {{ noResultsText() }}
              }
            }
          </li>
        }
      </ul>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Combobox implements ControlValueAccessor {
  /** The `id` of the text field, so an outer label can point at it. */
  readonly inputId = input.required<string>();
  readonly search = input.required<ComboboxSearch>();
  /** Needed only when values can be set before their option was ever listed. */
  readonly lookup = input<ComboboxLookup | null>(null);
  /** Options that are already in memory; they label a value even if they arrive after it. */
  readonly options = input<readonly ComboboxOption[]>([]);
  readonly placeholder = input('Search…');
  readonly noResultsText = input('No matches');
  readonly avatars = input(false);
  /** The option the value stands for, once known; `null` when the selection is cleared. */
  readonly selection = output<ComboboxOption | null>();
  /** How long to wait after the last key press before searching. */
  readonly debounceMs = input(250);

  protected readonly listId = `combobox-list-${String((nextId += 1))}`;
  protected readonly positions = POSITIONS;

  protected readonly isOpen = signal(false);
  protected readonly isDisabled = signal(false);
  protected readonly value = signal<number | null>(null);
  protected readonly selected = signal<ComboboxOption | null>(null);
  protected readonly results = signal<readonly ComboboxOption[]>([]);
  protected readonly status = signal<'idle' | 'loading' | 'error'>('idle');
  protected readonly activeIndex = signal(-1);
  protected readonly width = signal(0);

  /** What the user typed since opening the list; `null` while they have not typed. */
  private readonly term = signal<string | null>(null);
  private readonly known = new Map<number, ComboboxOption>();
  private readonly origin = viewChild.required(CdkOverlayOrigin);
  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
  private readonly destroyRef = inject(DestroyRef);

  private onChange: (value: number | null) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected readonly text = computed(() => this.term() ?? this.selected()?.label ?? '');

  protected readonly activeOptionId = computed(() =>
    this.isOpen() && this.activeIndex() >= 0 ? this.optionId(this.activeIndex()) : null,
  );

  protected readonly announcement = computed(() => {
    if (!this.isOpen()) {
      return '';
    }
    if (this.status() === 'loading') {
      return 'Searching…';
    }
    const count = this.results().length;

    return count === 0 ? this.noResultsText() : `${String(count)} suggestions available`;
  });

  constructor() {
    effect(() => {
      const options = this.options();
      const value = untracked(this.value);

      for (const option of options) {
        this.known.set(option.id, option);
      }

      const known = value === null ? undefined : this.known.get(value);
      if (known) {
        this.selected.set(known);
        this.selection.emit(known);
      }
    });

    // The query is `null` while the list is closed; opening it asks for the default suggestions.
    toObservable(computed(() => (this.isOpen() ? (this.term() ?? '') : null)))
      .pipe(
        filter((term) => term !== null),
        debounce((term) => timer(term === '' ? 0 : this.debounceMs())),
        tap(() => {
          this.status.set('loading');
        }),
        switchMap((term) =>
          this.search()(term).pipe(
            map((options) => ({ options, failed: false })),
            catchError(() => of({ options: [] as readonly ComboboxOption[], failed: true })),
          ),
        ),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(({ options, failed }) => {
        for (const option of options) {
          this.known.set(option.id, option);
        }
        this.results.set(options);
        this.status.set(failed ? 'error' : 'idle');
        const current = options.findIndex((option) => option.id === this.value());
        this.activeIndex.set(current >= 0 ? current : options.length > 0 ? 0 : -1);
      });
  }

  writeValue(id: number | null): void {
    this.value.set(id);

    if (id === null) {
      this.selected.set(null);
      this.selection.emit(null);
      return;
    }

    const known = this.known.get(id);
    if (known) {
      this.selected.set(known);
      this.selection.emit(known);
      return;
    }

    // Until the label is known, show the id rather than an empty field.
    this.selected.set({ id, label: String(id) });
    this.lookup()?.(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((option) => {
        if (option !== null && this.value() === id) {
          this.known.set(id, option);
          this.selected.set(option);
          this.selection.emit(option);
        }
      });
  }

  registerOnChange(fn: (value: number | null) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  private originElement(): HTMLElement {
    const element: unknown = this.origin().elementRef.nativeElement;

    if (!(element instanceof HTMLElement)) {
      throw new Error('The combobox origin is not an element.');
    }

    return element;
  }

  protected optionId(index: number): string {
    return `${this.listId}-option-${String(index)}`;
  }

  protected open(): void {
    if (this.isOpen() || this.isDisabled()) {
      return;
    }

    this.width.set(this.originElement().offsetWidth);
    // Nothing is known yet; say so instead of flashing "No matches" before the search starts.
    this.status.set('loading');
    this.isOpen.set(true);
  }

  protected close(): void {
    this.isOpen.set(false);
    this.term.set(null);
  }

  protected onInput(text: string): void {
    this.open();
    this.status.set('loading');
    this.term.set(text);
  }

  protected onBlur(): void {
    this.close();
    this.onTouched();
  }

  protected onOutsideClick(event: MouseEvent): void {
    if (!(event.target instanceof Node) || !this.originElement().contains(event.target)) {
      this.close();
    }
  }

  protected choose(option: ComboboxOption): void {
    this.known.set(option.id, option);
    this.value.set(option.id);
    this.selected.set(option);
    this.selection.emit(option);
    this.onChange(option.id);
    this.close();
  }

  protected clear(): void {
    this.value.set(null);
    this.selected.set(null);
    this.selection.emit(null);
    this.onChange(null);
    this.close();
    this.field().nativeElement.focus();
  }

  protected onKeydown(event: KeyboardEvent): void {
    const count = this.results().length;

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (this.isOpen()) {
          this.activeIndex.update((index) => (count === 0 ? -1 : (index + 1) % count));
        } else {
          this.open();
        }
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (this.isOpen()) {
          this.activeIndex.update((index) => (count === 0 ? -1 : (index - 1 + count) % count));
        } else {
          this.open();
        }
        break;
      case 'Home':
      case 'End':
        // Inside a text field these keys move the caret.
        break;
      case 'Enter': {
        const option = this.results()[this.activeIndex()];
        if (this.isOpen() && option) {
          event.preventDefault();
          this.choose(option);
        }
        break;
      }
      case 'Escape':
        if (this.isOpen()) {
          event.preventDefault();
          this.close();
        }
        break;
    }
  }
}
