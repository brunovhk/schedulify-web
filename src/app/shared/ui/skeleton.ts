import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Placeholder rows shown while data loads; screen readers skip them. */
@Component({
  selector: 'app-skeleton',
  template: `
    <div aria-hidden="true" class="space-y-4 rounded-card border border-slate-200 bg-white p-5">
      @for (line of lines(); track line) {
        <div class="flex items-center gap-4" data-skeleton-row>
          <div class="size-9 shrink-0 animate-pulse rounded-full bg-slate-200"></div>
          <div class="flex-1 space-y-2">
            <div class="h-3 w-2/5 animate-pulse rounded bg-slate-200"></div>
            <div class="h-3 w-3/5 animate-pulse rounded bg-slate-100"></div>
          </div>
          <div class="hidden h-6 w-20 animate-pulse rounded-full bg-slate-200 sm:block"></div>
        </div>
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
