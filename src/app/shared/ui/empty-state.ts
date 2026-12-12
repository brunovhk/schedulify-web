import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { AppIcon, IconName } from './icon';

/** What a list shows when there is nothing to list; an optional action goes in the content. */
@Component({
  selector: 'app-empty-state',
  imports: [AppIcon],
  host: { class: 'flex flex-col items-center px-6 py-12 text-center' },
  template: `
    <span
      class="mb-4 inline-flex size-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"
    >
      <app-icon [name]="icon()" size="1.5rem" />
    </span>
    <p class="text-base font-semibold text-slate-900">{{ heading() }}</p>
    @if (description(); as text) {
      <p class="mt-1 max-w-sm text-sm text-slate-600">{{ text }}</p>
    }
    <div class="mt-5 empty:hidden">
      <ng-content />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
  readonly heading = input.required<string>();
  readonly description = input<string | null>(null);
  readonly icon = input<IconName>('inbox');
}
