import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AppIcon } from '../../shared/ui/icon';

/**
 * One numbered block of the booking form. It is purely visual: every step belongs to the same
 * form, and `done` only reflects what has been filled in so far.
 */
@Component({
  selector: 'app-booking-step',
  imports: [AppIcon],
  host: { class: 'block rounded-card border border-slate-200 bg-white p-5 shadow-card sm:p-6' },
  template: `
    <div class="flex items-start gap-4">
      <span
        class="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
        [class]="
          done()
            ? 'bg-brand-700 text-white'
            : 'bg-brand-50 text-brand-800 ring-1 ring-brand-200 ring-inset'
        "
        aria-hidden="true"
      >
        @if (done()) {
          <app-icon name="check" size="1rem" />
        } @else {
          {{ number() }}
        }
      </span>
      <div class="min-w-0 flex-1">
        <h2 class="text-base font-semibold text-slate-900">
          {{ heading() }}
          @if (done()) {
            <span class="sr-only">(done)</span>
          }
        </h2>
        @if (description(); as text) {
          <p class="mt-0.5 text-sm text-slate-600">{{ text }}</p>
        }
        <div class="mt-4">
          <ng-content />
        </div>
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookingStep {
  readonly number = input.required<number>();
  readonly heading = input.required<string>();
  readonly description = input<string | null>(null);
  readonly done = input(false);
}
