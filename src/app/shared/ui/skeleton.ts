import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Placeholder bars shown while data loads; screen readers skip them. */
@Component({
  selector: 'app-skeleton',
  template: `
    <div aria-hidden="true" class="space-y-3">
      @for (line of lines(); track line) {
        <div class="h-10 animate-pulse rounded-md bg-slate-200"></div>
      }
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Skeleton {
  readonly count = input(5);

  protected readonly lines = computed(() =>
    Array.from({ length: this.count() }, (_, index) => index),
  );
}
