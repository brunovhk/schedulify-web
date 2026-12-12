import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SkeletonVariant = 'list' | 'schedule';

/**
 * Placeholder rows shown while data loads; screen readers skip them. The `schedule` variant has
 * the height of a dashboard schedule row (time, avatar, two lines), so nothing moves when the
 * real rows arrive.
 */
@Component({
  selector: 'app-skeleton',
  template: `
    @if (variant() === 'schedule') {
      <ul aria-hidden="true" class="divide-y divide-slate-100">
        @for (line of lines(); track line) {
          <li class="flex items-center gap-3 px-4 py-3" data-skeleton-row>
            <div
              class="h-4 w-[4.25rem] shrink-0 motion-safe:animate-pulse rounded bg-slate-200"
            ></div>
            <div class="size-9 shrink-0 motion-safe:animate-pulse rounded-full bg-slate-200"></div>
            <div class="flex-1 space-y-2">
              <div class="h-3 w-2/5 motion-safe:animate-pulse rounded bg-slate-200"></div>
              <div class="h-3 w-3/5 motion-safe:animate-pulse rounded bg-slate-100"></div>
            </div>
            <div
              class="hidden h-6 w-20 motion-safe:animate-pulse rounded-full bg-slate-200 sm:block"
            ></div>
          </li>
        }
      </ul>
    } @else {
      <div aria-hidden="true" class="space-y-4 rounded-card border border-slate-200 bg-white p-5">
        @for (line of lines(); track line) {
          <div class="flex items-center gap-4" data-skeleton-row>
            <div class="size-9 shrink-0 motion-safe:animate-pulse rounded-full bg-slate-200"></div>
            <div class="flex-1 space-y-2">
              <div class="h-3 w-2/5 motion-safe:animate-pulse rounded bg-slate-200"></div>
              <div class="h-3 w-3/5 motion-safe:animate-pulse rounded bg-slate-100"></div>
            </div>
            <div
              class="hidden h-6 w-20 motion-safe:animate-pulse rounded-full bg-slate-200 sm:block"
            ></div>
          </div>
        }
      </div>
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Skeleton {
  readonly count = input(5);
  readonly variant = input<SkeletonVariant>('list');

  protected readonly lines = computed(() =>
    Array.from({ length: this.count() }, (_, index) => index),
  );
}
