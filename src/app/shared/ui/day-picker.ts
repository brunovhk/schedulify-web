import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  forwardRef,
  inject,
  input,
  signal,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { FOCUS_RING } from './classes';
import { AppIcon } from './icon';

const MS_PER_DAY = 86_400_000;
const DAYS_IN_WEEK = 7;
const MONTH_FORMAT = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const FULL_DAY_FORMAT = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'full',
  timeZone: 'UTC',
});
const WEEKDAY_HEADERS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;
const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A `YYYY-MM-DD` day as a UTC timestamp. */
function toTime(day: string): number {
  return Date.parse(`${day}T00:00:00Z`);
}

function toDay(time: number): string {
  return new Date(time).toISOString().slice(0, 10);
}

export function addDays(day: string, count: number): string {
  return toDay(toTime(day) + count * MS_PER_DAY);
}

/** The same day of another month, or the last day of it when the month is shorter. */
export function addMonths(day: string, count: number): string {
  const date = new Date(toTime(day));
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + count, 1));
  const lastDay = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();

  return toDay(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth(), Math.min(date.getUTCDate(), lastDay)),
  );
}

/** Position of a day in a Monday-first week: 0 for Monday … 6 for Sunday. */
function weekdayIndex(day: string): number {
  return (new Date(toTime(day)).getUTCDay() + DAYS_IN_WEEK - 1) % DAYS_IN_WEEK;
}

function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

export interface CalendarCell {
  readonly day: string;
  readonly label: string;
  readonly disabled: boolean;
}

/**
 * A month calendar for choosing one day. The value is a `YYYY-MM-DD` string (or `''` when nothing
 * is chosen), so it replaces `<input type="date">` in a reactive form. Days outside `min`…`max`
 * cannot be chosen. It is a grid: arrow keys move by day and week, Home and End jump to the
 * start and end of the week, Page Up and Page Down change the month.
 */
@Component({
  selector: 'app-day-picker',
  imports: [AppIcon],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => DayPicker), multi: true },
  ],
  host: {
    class: 'block w-full max-w-sm rounded-card border border-slate-200 bg-white p-4',
    '(keydown)': 'onKeydown($event)',
  },
  template: `
    <div class="mb-3 flex items-center justify-between">
      <button
        type="button"
        class="inline-flex size-9 items-center justify-center rounded-control text-slate-700 hover:bg-slate-100 disabled:opacity-40 ${FOCUS_RING}"
        aria-label="Previous month"
        [disabled]="!canGoBack()"
        (click)="goToMonth(-1)"
      >
        <app-icon name="chevronLeft" size="1rem" />
      </button>
      <p class="text-sm font-semibold text-slate-900" aria-live="polite">{{ title() }}</p>
      <button
        type="button"
        class="inline-flex size-9 items-center justify-center rounded-control text-slate-700 hover:bg-slate-100 disabled:opacity-40 ${FOCUS_RING}"
        aria-label="Next month"
        [disabled]="!canGoForward()"
        (click)="goToMonth(1)"
      >
        <app-icon name="chevronRight" size="1rem" />
      </button>
    </div>

    <table
      role="grid"
      class="w-full table-fixed border-separate border-spacing-0.5 sm:border-spacing-1"
      [attr.aria-label]="title()"
    >
      <thead>
        <tr>
          @for (name of weekdays; track name) {
            <th scope="col" class="py-1 text-center text-xs font-medium text-slate-600">
              {{ name }}
            </th>
          }
        </tr>
      </thead>
      <tbody>
        @for (week of weeks(); track $index) {
          <tr>
            @for (cell of week; track $index) {
              <td class="p-0 text-center" [attr.aria-selected]="cell?.day === value()">
                @if (cell; as day) {
                  <button
                    type="button"
                    class="mx-auto inline-flex size-9 items-center sm:size-10 justify-center rounded-control text-sm tabular-nums disabled:cursor-not-allowed disabled:text-slate-400 ${FOCUS_RING}"
                    [class]="classesOf(day)"
                    [attr.data-day]="day.day"
                    [attr.aria-label]="fullLabel(day.day)"
                    [attr.aria-pressed]="day.day === value()"
                    [attr.aria-current]="day.day === today ? 'date' : null"
                    [attr.tabindex]="day.day === focusable() ? 0 : -1"
                    [disabled]="day.disabled || isDisabled()"
                    (click)="choose(day.day)"
                  >
                    {{ day.label }}
                  </button>
                }
              </td>
            }
          </tr>
        }
      </tbody>
    </table>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DayPicker implements ControlValueAccessor {
  /** The first day that can be chosen, `YYYY-MM-DD`. */
  readonly min = input.required<string>();
  /** The last day that can be chosen, `YYYY-MM-DD`. */
  readonly max = input.required<string>();

  protected readonly weekdays = WEEKDAY_HEADERS;
  protected readonly today = toDay(Date.now());
  protected readonly value = signal('');
  protected readonly isDisabled = signal(false);

  /** The first day of the month on display. */
  private readonly month = signal(monthStart(this.today));
  /** The day the keyboard is on; the only one in the tab order. */
  private readonly cursor = signal(this.today);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  protected readonly title = computed(() => MONTH_FORMAT.format(new Date(toTime(this.month()))));

  protected readonly weeks = computed((): (CalendarCell | null)[][] => {
    const first = this.month();
    const lead = weekdayIndex(first);
    const length = new Date(
      Date.UTC(Number(first.slice(0, 4)), Number(first.slice(5, 7)), 0),
    ).getUTCDate();
    const cells: (CalendarCell | null)[] = Array.from({ length: lead }, () => null);

    for (let offset = 0; offset < length; offset += 1) {
      const day = addDays(first, offset);
      cells.push({ day, label: String(offset + 1), disabled: this.outOfRange(day) });
    }
    while (cells.length % DAYS_IN_WEEK !== 0) {
      cells.push(null);
    }

    return Array.from({ length: cells.length / DAYS_IN_WEEK }, (_, row) =>
      cells.slice(row * DAYS_IN_WEEK, (row + 1) * DAYS_IN_WEEK),
    );
  });

  /** The day that takes the focus when the calendar is tabbed into. */
  protected readonly focusable = computed(() => {
    const candidates = [this.cursor(), this.value(), this.min()];

    return (
      candidates.find(
        (day) => day.startsWith(this.month().slice(0, 7)) && day !== '' && !this.outOfRange(day),
      ) ?? this.firstEnabled()
    );
  });

  protected readonly canGoBack = computed(() => addDays(this.month(), -1) >= this.min());
  protected readonly canGoForward = computed(() => addMonths(this.month(), 1) <= this.max());

  writeValue(value: string | null): void {
    const day = value !== null && DAY_PATTERN.test(value) ? value : '';

    this.value.set(day);
    if (day !== '') {
      this.month.set(monthStart(day));
      this.cursor.set(day);
    }
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.isDisabled.set(isDisabled);
  }

  protected fullLabel(day: string): string {
    return FULL_DAY_FORMAT.format(new Date(toTime(day)));
  }

  protected classesOf(cell: CalendarCell): string {
    if (cell.day === this.value()) {
      return 'bg-brand-700 font-semibold text-white';
    }

    return `text-slate-800 hover:bg-brand-50 ${cell.day === this.today ? 'font-semibold ring-1 ring-brand-600 ring-inset' : ''}`;
  }

  protected goToMonth(step: number): void {
    const next = monthStart(addMonths(this.month(), step));

    this.month.set(next);
    this.cursor.set(this.clamp(addMonths(this.cursor(), step)));
  }

  protected choose(day: string): void {
    this.value.set(day);
    this.cursor.set(day);
    this.onChange(day);
    this.onTouched();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!(event.target instanceof HTMLElement) || !event.target.hasAttribute('data-day')) {
      return;
    }

    const from = this.focusable();
    const moves: Readonly<Record<string, string>> = {
      ArrowLeft: addDays(from, -1),
      ArrowRight: addDays(from, 1),
      ArrowUp: addDays(from, -DAYS_IN_WEEK),
      ArrowDown: addDays(from, DAYS_IN_WEEK),
      Home: addDays(from, -weekdayIndex(from)),
      End: addDays(from, DAYS_IN_WEEK - 1 - weekdayIndex(from)),
      PageUp: addMonths(from, -1),
      PageDown: addMonths(from, 1),
    };
    const target = moves[event.key];

    if (target === undefined) {
      return;
    }

    event.preventDefault();
    const day = this.clamp(target);

    this.cursor.set(day);
    this.month.set(monthStart(day));
    afterNextRender(
      () => {
        this.host.querySelector<HTMLElement>(`[data-day="${day}"]`)?.focus();
      },
      { injector: this.injector },
    );
  }

  private outOfRange(day: string): boolean {
    return day < this.min() || day > this.max();
  }

  private clamp(day: string): string {
    return day < this.min() ? this.min() : day > this.max() ? this.max() : day;
  }

  private firstEnabled(): string {
    return this.min();
  }
}
