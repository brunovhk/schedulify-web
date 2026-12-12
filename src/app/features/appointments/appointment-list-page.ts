import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, finalize, map, of } from 'rxjs';
import { AppointmentService } from '../../core/api/appointment.service';
import { ClientService } from '../../core/api/client.service';
import { ProviderService } from '../../core/api/provider.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { APP_TIME_ZONE } from '../../shared/formatters';
import { readErrorMessage } from '../../shared/models/api.model';
import {
  AppointmentQuery,
  EMPTY_APPOINTMENT_QUERY,
  readAppointmentQuery,
  writeAppointmentQuery,
} from '../../shared/models/appointment-query';
import {
  APPOINTMENT_STATUSES,
  Appointment,
  AppointmentAction,
  AppointmentStatus,
  STATUS_LABELS,
  availableActions,
  isAppointmentStatus,
} from '../../shared/models/appointment.model';
import { EMPTY_QUERY } from '../../shared/models/pagination.model';
import { Provider } from '../../shared/models/provider.model';
import {
  Combobox,
  ComboboxLookup,
  ComboboxOption,
  ComboboxSearch,
  searchIn,
} from '../../shared/ui/combobox';
import { LIST_SCREEN_UI } from '../../shared/ui/list-screen';
import { StatusBadge } from '../../shared/ui/status-badge';

/** The API's largest page; plenty for the provider filter. */
const FILTER_LIST_SIZE = 100;
/** How many clients the client filter suggests at once. */
const CLIENT_SUGGESTIONS = 20;
const NOT_FOUND = 404;

/** The status each button moves an appointment to. */
const TARGET_STATUS: Readonly<Record<Exclude<AppointmentAction, 'reschedule'>, AppointmentStatus>> =
  {
    confirm: 'confirmed',
    complete: 'completed',
    no_show: 'no_show',
    cancel: 'cancelled',
  };

const ACTION_LABELS: Readonly<Record<AppointmentAction, string>> = {
  confirm: 'Confirm',
  complete: 'Complete',
  no_show: 'No-show',
  cancel: 'Cancel',
  reschedule: 'Reschedule',
};

@Component({
  selector: 'app-appointment-list-page',
  imports: [DatePipe, FormsModule, RouterLink, Combobox, LIST_SCREEN_UI, StatusBadge],
  templateUrl: './appointment-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentListPage {
  private readonly appointments = inject(AppointmentService);
  private readonly clientService = inject(ClientService);
  private readonly providerService = inject(ProviderService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly auth = inject(AuthService);

  protected readonly timeZone = APP_TIME_ZONE;
  protected readonly store = this.appointments.list;
  protected readonly query = signal<AppointmentQuery>(EMPTY_APPOINTMENT_QUERY);
  protected readonly providers = signal<readonly Provider[]>([]);
  protected readonly statuses = APPOINTMENT_STATUSES.map((status) => ({
    value: status,
    label: STATUS_LABELS[status],
  }));
  protected readonly cancelTarget = signal<Appointment | null>(null);
  /** The appointment a request is in flight for; its buttons are disabled meanwhile. */
  protected readonly busyId = signal<number | null>(null);

  protected readonly providerOptions = computed(() =>
    this.providers().map((provider): ComboboxOption => ({
      id: provider.id,
      label: provider.name,
      detail: provider.specialty,
    })),
  );
  protected readonly searchProviders: ComboboxSearch = searchIn(() => this.providerOptions());

  /** Clients are searched on the server, so the list is never capped at one page. */
  protected readonly searchClients: ComboboxSearch = (term) =>
    this.clientService
      .fetch({ ...EMPTY_QUERY, search: term.trim(), perPage: CLIENT_SUGGESTIONS })
      .pipe(
        map((page) =>
          page.data.map((client): ComboboxOption => ({
            id: client.id,
            label: client.name,
            detail: client.email,
          })),
        ),
      );

  protected readonly lookupClient: ComboboxLookup = (id) =>
    this.clientService.get(id).pipe(
      map((client): ComboboxOption | null => ({
        id: client.id,
        label: client.name,
        detail: client.email,
      })),
      catchError(() => of(null)),
    );

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const query = readAppointmentQuery(params);

      this.query.set(query);
      this.store.load(query);
    });

    this.destroyRef.onDestroy(() => {
      this.store.cancel();
    });

    // The provider filter is an optional extra: the list works without it if this fails.
    this.providerService
      .fetch({ ...EMPTY_QUERY, perPage: FILTER_LIST_SIZE })
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(),
      )
      .subscribe((providers) => {
        this.providers.set(providers?.data ?? []);
      });
  }

  protected get hasFilters(): boolean {
    const { date, providerId, clientId, status } = this.query();

    return date !== null || providerId !== null || clientId !== null || status !== null;
  }

  protected show(change: Partial<AppointmentQuery>): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: writeAppointmentQuery({ ...this.query(), ...change }),
    });
  }

  protected clearFilters(): void {
    this.show({ ...EMPTY_APPOINTMENT_QUERY });
  }

  protected onDate(value: string): void {
    this.show({ date: value === '' ? null : value, page: 1 });
  }

  protected onProvider(providerId: number | null): void {
    this.show({ providerId, page: 1 });
  }

  protected onClient(clientId: number | null): void {
    this.show({ clientId, page: 1 });
  }

  protected onStatus(value: string): void {
    this.show({ status: isAppointmentStatus(value) ? value : null, page: 1 });
  }

  protected reload(): void {
    this.store.load(this.query());
  }

  protected actionsFor(appointment: Appointment): readonly AppointmentAction[] {
    return availableActions(appointment, this.auth.isAdmin(), Date.now());
  }

  protected label(action: AppointmentAction): string {
    return ACTION_LABELS[action];
  }

  /** Buttons that change the status; rescheduling is a link to its own page. */
  protected run(appointment: Appointment, action: AppointmentAction): void {
    if (action === 'reschedule') {
      return;
    }
    if (action === 'cancel') {
      this.cancelTarget.set(appointment);
      return;
    }

    this.changeStatus(appointment, TARGET_STATUS[action]);
  }

  protected confirmCancel(): void {
    const target = this.cancelTarget();

    this.cancelTarget.set(null);
    if (target !== null) {
      this.changeStatus(target, 'cancelled');
    }
  }

  protected cancelMessage(): string {
    const target = this.cancelTarget();

    return target === null
      ? ''
      : `${target.client.name}'s ${target.service.name} appointment will be cancelled and its time becomes free again. This cannot be undone.`;
  }

  /**
   * The new status is shown at once and put back if the API refuses it. Only status changes are
   * optimistic: booking and rescheduling depend on rules and free times that only the server knows.
   */
  private changeStatus(appointment: Appointment, status: AppointmentStatus): void {
    const undo = this.store.update(
      (item) => item.id === appointment.id,
      (item) => ({ ...item, status, status_label: STATUS_LABELS[status] }),
    );

    this.busyId.set(appointment.id);
    this.appointments
      .updateStatus(appointment.id, status)
      .pipe(
        finalize(() => {
          this.busyId.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.notifications.success(
            `${appointment.client.name}'s appointment is now ${STATUS_LABELS[status].toLowerCase()}.`,
          );
          this.reload();
        },
        error: (error: unknown) => {
          undo();

          if (!(error instanceof HttpErrorResponse)) {
            return;
          }

          // `403`, `429` and server failures are already reported by the error interceptor.
          if (error.status === NOT_FOUND) {
            this.notifications.error('This appointment no longer exists.');
          } else if (error.status === 409 || error.status === 422) {
            this.notifications.error(readErrorMessage(error, 'The status could not be changed.'));
          }
          // Whatever went wrong, what is on screen may be out of date.
          this.reload();
        },
      });
  }
}
