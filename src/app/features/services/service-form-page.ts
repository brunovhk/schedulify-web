import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, map, Observable } from 'rxjs';
import { ProviderService } from '../../core/api/provider.service';
import { ServiceCatalogService } from '../../core/api/service-catalog.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { price, toCents } from '../../shared/forms/money';
import { applyServerErrors, revalidate } from '../../shared/forms/server-errors';
import { multipleOf } from '../../shared/forms/validators';
import { readValidationErrors } from '../../shared/models/api.model';
import { EMPTY_QUERY } from '../../shared/models/pagination.model';
import { Provider } from '../../shared/models/provider.model';
import { Service, ServiceInput } from '../../shared/models/service.model';
import { FieldError } from '../../shared/ui/field-error';
import { Skeleton } from '../../shared/ui/skeleton';

interface ServiceForm {
  name: FormControl<string>;
  description: FormControl<string>;
  duration_minutes: FormControl<number | null>;
  price: FormControl<string>;
  is_active: FormControl<boolean>;
}

/** Limits enforced by the API. */
const MIN_DURATION = 5;
const MAX_DURATION = 480;
const DURATION_STEP = 5;
const MAX_PRICE_CENTS = 10_000_000;
const OFFERED_BY_SIZE = 100;

@Component({
  selector: 'app-service-form-page',
  imports: [ReactiveFormsModule, RouterLink, FieldError, Skeleton],
  templateUrl: './service-form-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceFormPage {
  private readonly catalog = inject(ServiceCatalogService);
  private readonly providers = inject(ProviderService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly idParam = inject(ActivatedRoute).snapshot.paramMap.get('id');

  /** `null` when creating. */
  private readonly serviceId = this.idParam === null ? null : Number(this.idParam);

  protected readonly isEditing = this.idParam !== null;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly isSubmitting = signal(false);
  /** Providers offering this service; they are managed from each provider's form. */
  protected readonly offeredBy = signal<readonly Provider[]>([]);
  protected readonly durationStep = DURATION_STEP;
  protected readonly form = new FormGroup<ServiceForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
    description: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(2000)],
    }),
    duration_minutes: new FormControl<number | null>(30, {
      validators: [
        Validators.required,
        Validators.min(MIN_DURATION),
        Validators.max(MAX_DURATION),
        multipleOf(DURATION_STEP),
      ],
    }),
    price: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, price(MAX_PRICE_CENTS)],
    }),
    is_active: new FormControl(true, { nonNullable: true }),
  });

  constructor() {
    if (this.serviceId !== null && !Number.isInteger(this.serviceId)) {
      void this.router.navigate(['/services']);
      return;
    }

    this.load();
  }

  protected load(): void {
    const id = this.serviceId;

    if (id === null) {
      this.status.set('ready');
      return;
    }

    this.status.set('loading');

    const offeredBy$: Observable<readonly Provider[]> = this.providers
      .fetch({
        ...EMPTY_QUERY,
        relatedId: id,
        perPage: OFFERED_BY_SIZE,
      })
      .pipe(map((page) => page.data));

    forkJoin([this.catalog.get(id), offeredBy$])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([service, providers]) => {
          this.fill(service);
          this.offeredBy.set(providers);
          this.status.set('ready');
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.notifications.error('This service no longer exists.');
            void this.router.navigate(['/services']);
          } else {
            this.status.set('error');
          }
        },
      });
  }

  protected submit(): void {
    // Server messages describe the previous attempt; validating again clears them.
    revalidate(this.form);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const input = this.toInput();
    const request =
      this.serviceId === null
        ? this.catalog.create(input)
        : this.catalog.update(this.serviceId, input);

    this.isSubmitting.set(true);
    request
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (service) => {
          this.notifications.success(
            `${service.name} was ${this.isEditing ? 'updated' : 'created'}.`,
          );
          void this.router.navigate(['/services']);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            applyServerErrors(this.form, readValidationErrors(error.error), {
              price_cents: 'price',
            });
          }
        },
      });
  }

  private fill(service: Service): void {
    this.form.setValue({
      name: service.name,
      description: service.description ?? '',
      duration_minutes: service.duration_minutes,
      price: service.price,
      is_active: service.is_active,
    });
  }

  private toInput(): ServiceInput {
    const value = this.form.getRawValue();

    return {
      name: value.name.trim(),
      description: value.description.trim() || null,
      duration_minutes: value.duration_minutes ?? MIN_DURATION,
      price_cents: toCents(value.price) ?? 0,
      is_active: value.is_active,
    };
  }
}
