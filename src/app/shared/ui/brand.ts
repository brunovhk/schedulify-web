import { ChangeDetectionStrategy, Component } from '@angular/core';
import { AppIcon } from './icon';

/** The Schedulify mark and wordmark. */
@Component({
  selector: 'app-brand',
  imports: [AppIcon],
  host: { class: 'inline-flex items-center gap-2.5' },
  template: `
    <span
      class="inline-flex size-9 items-center justify-center rounded-lg bg-brand-700 text-white"
      aria-hidden="true"
    >
      <app-icon name="calendarCheck" />
    </span>
    <span class="text-lg font-semibold tracking-tight text-slate-900">Schedulify</span>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Brand {}
