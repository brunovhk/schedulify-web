import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppButton } from './button';
import { FOCUS_RING } from './classes';
import { AppIcon, IconName } from './icon';

export type StatStatus = 'loading' | 'loaded' | 'error';

/**
 * One number of the dashboard. The loading and error states take the space of the loaded one, so
 * the page does not move while its requests come back. With a `link` the whole card is a link;
 * `linkLabel` says where it goes, as the card alone would read as plain text.
 */
@Component({
  selector: 'app-stat-card',
  imports: [AppButton, AppIcon, RouterLink],
  host: {
    class: 'relative block rounded-card border border-slate-200 bg-white p-4 shadow-card sm:p-5',
    '[attr.aria-busy]': "status() === 'loading'",
  },
  template: `
    <div class="flex items-center gap-2.5 text-sm font-medium text-slate-700">
      <span
        class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700"
      >
        <app-icon [name]="icon()" size="1rem" />
      </span>
      {{ label() }}
    </div>

    @switch (status()) {
      @case ('loading') {
        <div aria-hidden="true">
          <div class="mt-3 flex h-9 items-center">
            <div class="h-7 w-14 rounded bg-slate-200 motion-safe:animate-pulse"></div>
          </div>
          <div class="mt-1 h-8 pt-1">
            <div class="h-3 w-24 rounded bg-slate-100 motion-safe:animate-pulse"></div>
          </div>
        </div>
      }
      @case ('error') {
        <div class="mt-3 h-9">
          <p class="flex h-9 items-center gap-1.5 text-sm font-medium text-red-700">
            <app-icon name="circleAlert" size="1rem" />
            Could not load
          </p>
        </div>
        <div class="mt-1 h-8">
          <button
            type="button"
            appButton
            variant="ghost"
            size="sm"
            class="-ml-3"
            [attr.aria-label]="'Try loading ' + label().toLowerCase() + ' again'"
            (click)="retry.emit()"
          >
            <app-icon name="refreshCw" size="1rem" />
            Try again
          </button>
        </div>
      }
      @default {
        <p
          class="mt-3 h-9 motion-safe:animate-enter text-3xl leading-9 font-semibold tracking-tight text-slate-900 tabular-nums"
        >
          {{ value() }}
        </p>
        <p class="mt-1 min-h-8 text-xs text-slate-600">{{ hint() }}</p>
        @if (link(); as target) {
          <a
            class="absolute inset-0 rounded-card ${FOCUS_RING}"
            [routerLink]="target"
            [queryParams]="queryParams()"
            [attr.aria-label]="linkLabel()"
          ></a>
        }
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatCard {
  readonly label = input.required<string>();
  readonly icon = input.required<IconName>();
  readonly status = input<StatStatus>('loaded');
  readonly value = input<number | string>('');
  readonly hint = input('');
  readonly link = input<string | null>(null);
  readonly queryParams = input<Readonly<Record<string, string>> | null>(null);
  readonly linkLabel = input<string | null>(null);

  readonly retry = output();
}
