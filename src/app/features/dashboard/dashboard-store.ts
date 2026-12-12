import { DestroyRef, inject, Injectable, signal, WritableSignal, computed } from '@angular/core';
import { map, Observable, Subscription } from 'rxjs';
import { AppointmentService } from '../../core/api/appointment.service';
import { ClientService } from '../../core/api/client.service';
import { ProviderService } from '../../core/api/provider.service';
import { ServiceCatalogService } from '../../core/api/service-catalog.service';
import { dayFromToday } from '../../shared/formatters';
import { EMPTY_APPOINTMENT_QUERY } from '../../shared/models/appointment-query';
import { Appointment, AppointmentStatus } from '../../shared/models/appointment.model';
import { EMPTY_QUERY, Paginated } from '../../shared/models/pagination.model';

export type CardStatus = 'loading' | 'loaded' | 'error';

/** One independent block of the dashboard: its request fails or succeeds on its own. */
export interface Card<T> {
  readonly status: CardStatus;
  readonly value: T | null;
}

export interface DaySchedule {
  /** The day as `YYYY-MM-DD`, which is also the filter the appointments list understands. */
  readonly day: string;
  readonly appointments: readonly Appointment[];
  /** The API's count, which can be larger than what was fetched. */
  readonly total: number;
}

export type CardKey = 'today' | 'tomorrow' | 'awaiting' | 'providers' | 'services' | 'clients';

/** The largest page the API serves; a busy day beyond it is shown as "and N more". */
export const DAY_PAGE_SIZE = 100;

const LOADING = { status: 'loading', value: null } as const;

/**
 * What the dashboard shows. Every number comes from an existing list endpoint (`meta.total` of a
 * one-item page for the counts, a day filter for the schedules) and each request is tracked on
 * its own, so one failure leaves the rest of the page working. Provide it on the page.
 */
@Injectable()
export class DashboardStore {
  private readonly appointments = inject(AppointmentService);
  private readonly providerService = inject(ProviderService);
  private readonly services = inject(ServiceCatalogService);
  private readonly clientService = inject(ClientService);
  private readonly requests = new Map<CardKey, Subscription>();

  readonly today = signal<Card<DaySchedule>>(LOADING);
  readonly tomorrow = signal<Card<DaySchedule>>(LOADING);
  readonly awaiting = signal<Card<number>>(LOADING);
  readonly providers = signal<Card<number>>(LOADING);
  readonly serviceCount = signal<Card<number>>(LOADING);
  readonly clients = signal<Card<number>>(LOADING);

  /** The appointments of today that still count: cancelled ones free their time again. */
  readonly todayActive = computed(() => {
    const today = this.today().value;

    if (today === null) {
      return null;
    }

    const cancelled = today.appointments.filter((item) => item.status === 'cancelled').length;

    return today.total - cancelled;
  });

  /** How many of today's appointments are in each status, for the hint under the count. */
  readonly todayByStatus = computed((): Readonly<Partial<Record<AppointmentStatus, number>>> => {
    const counts: Partial<Record<AppointmentStatus, number>> = {};

    for (const item of this.today().value?.appointments ?? []) {
      counts[item.status] = (counts[item.status] ?? 0) + 1;
    }

    return counts;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      for (const request of this.requests.values()) {
        request.unsubscribe();
      }
    });
  }

  loadAll(): void {
    (['today', 'tomorrow', 'awaiting', 'providers', 'services', 'clients'] as const).forEach(
      (key) => {
        this.load(key);
      },
    );
  }

  /** Loads one block again, for instance after it failed. */
  load(key: CardKey): void {
    switch (key) {
      case 'today':
        this.track(key, this.today, this.day(dayFromToday()));
        break;
      case 'tomorrow':
        this.track(key, this.tomorrow, this.day(dayFromToday(1)));
        break;
      case 'awaiting':
        this.track(
          key,
          this.awaiting,
          this.appointments
            .fetch({ ...EMPTY_APPOINTMENT_QUERY, status: 'scheduled', perPage: 1 })
            .pipe(map(total)),
        );
        break;
      case 'providers':
        this.track(
          key,
          this.providers,
          this.providerService
            .fetch({ ...EMPTY_QUERY, isActive: true, perPage: 1 })
            .pipe(map(total)),
        );
        break;
      case 'services':
        this.track(
          key,
          this.serviceCount,
          this.services.fetch({ ...EMPTY_QUERY, isActive: true, perPage: 1 }).pipe(map(total)),
        );
        break;
      case 'clients':
        this.track(
          key,
          this.clients,
          this.clientService.fetch({ ...EMPTY_QUERY, perPage: 1 }).pipe(map(total)),
        );
        break;
    }
  }

  private day(day: string): Observable<DaySchedule> {
    return this.appointments
      .fetch({ ...EMPTY_APPOINTMENT_QUERY, date: day, perPage: DAY_PAGE_SIZE })
      .pipe(map((page) => ({ day, appointments: page.data, total: page.meta.total })));
  }

  private track<T>(key: CardKey, state: WritableSignal<Card<T>>, source: Observable<T>): void {
    this.requests.get(key)?.unsubscribe();
    state.set(LOADING);
    this.requests.set(
      key,
      source.subscribe({
        next: (value) => {
          state.set({ status: 'loaded', value });
        },
        error: () => {
          state.set({ status: 'error', value: null });
        },
      }),
    );
  }
}

function total(page: Paginated<unknown>): number {
  return page.meta.total;
}
