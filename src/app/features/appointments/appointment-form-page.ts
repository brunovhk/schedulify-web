import { CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  catchError,
  distinctUntilChanged,
  finalize,
  forkJoin,
  map,
  of,
  skip,
  startWith,
  switchMap,
  tap,
} from 'rxjs';
import { AppointmentService } from '../../core/api/appointment.service';
import { ClientService } from '../../core/api/client.service';
import { ProviderService } from '../../core/api/provider.service';
import { ServiceCatalogService } from '../../core/api/service-catalog.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { applyServerErrors, revalidate } from '../../shared/forms/server-errors';
import {
  APP_TIME_ZONE,
  BOOKING_HORIZON_DAYS,
  CURRENCY_CODE,
  dayFromToday,
} from '../../shared/formatters';
import { readErrorMessage, readValidationErrors } from '../../shared/models/api.model';
import { positiveInteger } from '../../shared/models/list-query-params';
import { EMPTY_QUERY } from '../../shared/models/pagination.model';
import { Provider } from '../../shared/models/provider.model';
import { Service } from '../../shared/models/service.model';
import { Combobox, ComboboxOption, ComboboxSearch, searchIn } from '../../shared/ui/combobox';
import { DayPicker } from '../../shared/ui/day-picker';
import { FORM_SCREEN_UI } from '../../shared/ui/form-screen';
import { BookingStep } from './booking-step';
import { SlotPicker } from './slot-picker';

interface AppointmentForm {
  client_id: FormControl<number | null>;
  service_id: FormControl<number | null>;
  provider_id: FormControl<number | null>;
  date: FormControl<string>;
  notes: FormControl<string>;
}

/** The API's largest page; plenty for the pick lists of this screen. */
const PICK_LIST_SIZE = 100;
/** How many clients the client field suggests at once. */
const CLIENT_SUGGESTIONS = 20;
const CONFLICT = 409;

@Component({
  selector: 'app-appointment-form-page',
  imports: [
    CurrencyPipe,
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    BookingStep,
    Combobox,
    DayPicker,
    FORM_SCREEN_UI,
    SlotPicker,
  ],
  templateUrl: './appointment-form-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentFormPage {
  private readonly appointments = inject(AppointmentService);
  private readonly clientService = inject(ClientService);
  private readonly serviceCatalog = inject(ServiceCatalogService);
  private readonly providerService = inject(ProviderService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly preselectedClient = positiveInteger(
    inject(ActivatedRoute).snapshot.queryParamMap.get('client_id'),
  );
  private readonly picker = viewChild(SlotPicker);

  protected readonly timeZone = APP_TIME_ZONE;
  protected readonly currency = CURRENCY_CODE;
  protected readonly firstDay = dayFromToday();
  protected readonly lastDay = dayFromToday(BOOKING_HORIZON_DAYS);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly isSubmitting = signal(false);
  protected readonly services = signal<readonly Service[]>([]);
  protected readonly providers = signal<readonly Provider[]>([]);
  protected readonly providersLoaded = signal(false);
  /** What the summary shows; the combobox reports the option behind each chosen id. */
  protected readonly client = signal<ComboboxOption | null>(null);
  protected readonly provider = signal<ComboboxOption | null>(null);
  protected readonly slot = signal<string | null>(null);
  protected readonly slotTried = signal(false);
  /** A refusal that belongs to no single field, such as a time that was taken meanwhile. */
  protected readonly submitError = signal<string | null>(null);
  protected readonly form = new FormGroup<AppointmentForm>({
    client_id: new FormControl<number | null>(null, Validators.required),
    service_id: new FormControl<number | null>(null, Validators.required),
    provider_id: new FormControl<number | null>(null, Validators.required),
    date: new FormControl('', { nonNullable: true, validators: Validators.required }),
    notes: new FormControl('', { nonNullable: true, validators: Validators.maxLength(2000) }),
  });

  /** The client from the `client_id` query parameter, so the field can show its name. */
  protected readonly clientSeed = signal<readonly ComboboxOption[]>([]);
  protected readonly providerOptions = computed(() =>
    this.providers().map((provider): ComboboxOption => ({
      id: provider.id,
      label: provider.name,
      detail: provider.specialty,
    })),
  );
  protected readonly searchProviders: ComboboxSearch = searchIn(() => this.providerOptions());
  /** Clients are searched on the server, so the field is never capped at one page. */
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

  protected readonly clientId = toSignal(
    this.form.controls.client_id.valueChanges.pipe(startWith(null)),
    { initialValue: null },
  );
  protected readonly serviceId = toSignal(
    this.form.controls.service_id.valueChanges.pipe(startWith(null)),
    { initialValue: null },
  );
  protected readonly providerId = toSignal(
    this.form.controls.provider_id.valueChanges.pipe(startWith(null)),
    { initialValue: null },
  );
  protected readonly date = toSignal(this.form.controls.date.valueChanges.pipe(startWith('')), {
    initialValue: '',
  });

  protected readonly selectedService = computed(
    () => this.services().find((service) => service.id === this.serviceId()) ?? null,
  );

  constructor() {
    // Only providers that offer the chosen service can be booked for it.
    this.form.controls.service_id.valueChanges
      .pipe(
        // Validating the form emits the current value again; only a real change resets the rest.
        startWith(null),
        distinctUntilChanged(),
        skip(1),
        tap(() => {
          this.form.controls.provider_id.setValue(null);
          this.providers.set([]);
          this.providersLoaded.set(false);
        }),
        switchMap((serviceId) =>
          serviceId === null
            ? of(null)
            : this.providerService
                .fetch({
                  ...EMPTY_QUERY,
                  isActive: true,
                  relatedId: serviceId,
                  perPage: PICK_LIST_SIZE,
                })
                .pipe(catchError(() => of(null))),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((page) => {
        this.providers.set(page?.data ?? []);
        this.providersLoaded.set(page !== null);
      });

    this.load();
  }

  protected load(): void {
    this.status.set('loading');

    forkJoin([
      this.serviceCatalog.fetch({ ...EMPTY_QUERY, isActive: true, perPage: PICK_LIST_SIZE }),
      this.preselectedClient === null
        ? of(null)
        : this.clientService.get(this.preselectedClient).pipe(catchError(() => of(null))),
    ])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([services, client]) => {
          this.services.set(services.data);

          if (client !== null) {
            this.clientSeed.set([{ id: client.id, label: client.name, detail: client.email }]);
            this.form.controls.client_id.setValue(client.id);
          }
          this.status.set('ready');
        },
        error: () => {
          this.status.set('error');
        },
      });
  }

  protected submit(): void {
    this.submitError.set(null);
    this.slotTried.set(true);
    revalidate(this.form);

    const startsAt = this.slot();

    if (this.form.invalid || startsAt === null) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();

    if (value.client_id === null || value.service_id === null || value.provider_id === null) {
      return;
    }

    this.isSubmitting.set(true);
    this.appointments
      .book({
        client_id: value.client_id,
        service_id: value.service_id,
        provider_id: value.provider_id,
        starts_at: startsAt,
        notes: value.notes.trim() || null,
      })
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (appointment) => {
          this.notifications.success(`Appointment booked for ${appointment.client.name}.`);
          void this.router.navigate(['/appointments']);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            this.showRefusal(error);
          }
        },
      });
  }

  private showRefusal(error: HttpErrorResponse): void {
    const fieldErrors = readValidationErrors(error.error);

    if (Object.keys(fieldErrors).length > 0) {
      applyServerErrors(this.form, fieldErrors);
      return;
    }

    if (error.status === CONFLICT) {
      // Somebody else got the time first: show what is still open.
      this.picker()?.reload();
    }
    if (error.status === CONFLICT || error.status === 422) {
      this.submitError.set(readErrorMessage(error, 'The appointment could not be booked.'));
    }
  }
}
