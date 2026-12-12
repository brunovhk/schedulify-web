import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_TIME_ZONE } from '../../shared/formatters';
import { AppButton } from '../../shared/ui/button';
import { FOCUS_RING } from '../../shared/ui/classes';
import { Avatar } from '../../shared/ui/avatar';
import { AppIcon } from '../../shared/ui/icon';
import { Skeleton } from '../../shared/ui/skeleton';
import { StatusBadge } from '../../shared/ui/status-badge';
import { Card, DaySchedule } from './dashboard-store';

const ROWS_SHOWN = 8;

/** The appointments of one day: loading, empty, failed or listed, in the space the list takes. */
@Component({
  selector: 'app-schedule-panel',
  imports: [Avatar, AppButton, AppIcon, DatePipe, RouterLink, Skeleton, StatusBadge],
  host: {
    class: 'block overflow-hidden rounded-card border border-slate-200 bg-white shadow-card',
    '[attr.aria-busy]': "card().status === 'loading'",
  },
  template: `
    <div class="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3.5">
      <h2 class="text-base font-semibold text-slate-900">{{ heading() }}</h2>
      @if (card().value; as schedule) {
        <p class="text-xs font-medium text-slate-600 tabular-nums">{{ countLabel() }}</p>
      }
    </div>

    @switch (card().status) {
      @case ('loading') {
        <app-skeleton variant="schedule" [count]="4" />
      }
      @case ('error') {
        <div class="flex flex-col items-center px-6 py-10 text-center">
          <span
            class="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-red-50 text-red-700"
          >
            <app-icon name="circleAlert" size="1.25rem" />
          </span>
          <p class="text-sm font-semibold text-slate-900">
            The {{ heading().toLowerCase() }} schedule could not be loaded.
          </p>
          <button type="button" appButton variant="secondary" class="mt-4" (click)="retry.emit()">
            <app-icon name="refreshCw" size="1rem" />
            Try again
          </button>
        </div>
      }
      @default {
        @if (card().value; as schedule) {
          @if (schedule.appointments.length === 0) {
            <div class="flex flex-col items-center px-6 py-10 text-center">
              <span
                class="mb-3 inline-flex size-11 items-center justify-center rounded-full bg-slate-100 text-slate-500"
              >
                <app-icon name="calendarDays" size="1.25rem" />
              </span>
              <p class="text-sm font-semibold text-slate-900">{{ emptyHeading() }}</p>
              <p class="mt-1 text-sm text-slate-600">Book one to see it here.</p>
              <a appButton variant="secondary" class="mt-4" routerLink="/appointments/new">
                <app-icon name="plus" size="1rem" />
                Book appointment
              </a>
            </div>
          } @else {
            <ul class="divide-y divide-slate-100 motion-safe:animate-enter">
              @for (appointment of shown(); track appointment.id) {
                <li
                  class="grid grid-cols-[4.25rem_2.25rem_minmax(0,1fr)] items-center gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[4.25rem_2.25rem_minmax(0,1fr)_auto]"
                >
                  <span class="text-sm font-medium text-slate-900 tabular-nums">
                    {{ appointment.starts_at | date: 'shortTime' : timeZone }}
                  </span>
                  <app-avatar [name]="appointment.client.name" />
                  <span class="min-w-0">
                    <span
                      class="block truncate text-sm font-medium"
                      [class]="
                        appointment.status === 'completed' || appointment.status === 'cancelled'
                          ? 'text-slate-600'
                          : 'text-slate-900'
                      "
                    >
                      {{ appointment.client.name }}
                    </span>
                    <span class="block truncate text-xs text-slate-600">
                      {{ appointment.service.name }} · {{ appointment.provider.name }}
                    </span>
                  </span>
                  <app-status-badge
                    class="col-start-3 justify-self-start sm:col-start-4 sm:row-start-1"
                    [status]="appointment.status"
                  />
                </li>
              }
            </ul>
          }
        }
      }
    }

    <div class="border-t border-slate-200 px-4 py-2.5">
      <a
        class="inline-flex h-9 items-center gap-1.5 rounded-control text-sm font-medium text-brand-700 hover:text-brand-800 ${FOCUS_RING}"
        routerLink="/appointments"
        [queryParams]="{ date: day() }"
      >
        {{ viewAllLabel() }}
        <app-icon name="chevronRight" size="1rem" />
      </a>
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SchedulePanel {
  readonly heading = input.required<string>();
  readonly card = input.required<Card<DaySchedule>>();
  /** The day this panel stands for, `YYYY-MM-DD`; the "view" link opens the list on it. */
  readonly day = input.required<string>();
  readonly emptyHeading = input.required<string>();
  readonly viewAllLabel = input.required<string>();

  readonly retry = output();

  protected readonly timeZone = APP_TIME_ZONE;

  protected readonly shown = computed(
    () => this.card().value?.appointments.slice(0, ROWS_SHOWN) ?? [],
  );

  protected readonly countLabel = computed(() => {
    const schedule = this.card().value;

    if (schedule === null) {
      return '';
    }

    const hidden = schedule.total - this.shown().length;
    const count = `${String(schedule.total)} ${schedule.total === 1 ? 'appointment' : 'appointments'}`;

    return hidden > 0 ? `${count} · ${String(hidden)} more in the list` : count;
  });
}
