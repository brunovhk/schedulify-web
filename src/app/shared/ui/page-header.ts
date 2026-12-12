import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FOCUS_RING } from './classes';
import { AppIcon } from './icon';

/** The title block of a page: optional back link, heading, description and a slot for actions. */
@Component({
  selector: 'app-page-header',
  imports: [RouterLink, AppIcon],
  host: { class: 'mb-6 block' },
  template: `
    @if (backLink(); as link) {
      <a
        [routerLink]="link"
        class="mb-3 inline-flex items-center gap-1.5 rounded-md text-sm font-medium text-slate-600 hover:text-slate-900 ${FOCUS_RING}"
      >
        <app-icon name="arrowLeft" size="1rem" />
        {{ backLabel() }}
      </a>
    }
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div class="min-w-0">
        <h1 class="text-2xl font-semibold tracking-tight text-slate-900">{{ heading() }}</h1>
        @if (description(); as text) {
          <p class="mt-1 text-sm text-slate-600">{{ text }}</p>
        }
      </div>
      <div class="flex flex-wrap items-center gap-3 empty:hidden">
        <ng-content />
      </div>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  readonly heading = input.required<string>();
  readonly description = input<string | null>(null);
  /** Router link of the "back" affordance; no link is shown without it. */
  readonly backLink = input<string | readonly string[] | null>(null);
  readonly backLabel = input('Back');
}
