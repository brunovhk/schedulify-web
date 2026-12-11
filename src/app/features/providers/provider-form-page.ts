import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin, Observable, of } from 'rxjs';
import { ProviderService } from '../../core/api/provider.service';
import { ServiceCatalogService } from '../../core/api/service-catalog.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { applyServerErrors, revalidate } from '../../shared/forms/server-errors';
import { readValidationErrors } from '../../shared/models/api.model';
import { EMPTY_QUERY } from '../../shared/models/pagination.model';
import { Provider, ProviderInput } from '../../shared/models/provider.model';
import { Service } from '../../shared/models/service.model';
import { FieldError } from '../../shared/ui/field-error';
import { Skeleton } from '../../shared/ui/skeleton';

interface ProviderForm {
  name: FormControl<string>;
  email: FormControl<string>;
  phone: FormControl<string>;
  specialty: FormControl<string>;
  is_active: FormControl<boolean>;
  service_ids: FormControl<readonly number[]>;
}

/** The API's largest page; plenty for a catalog shown as a checklist. */
const CHECKLIST_SIZE = 100;

@Component({
  selector: 'app-provider-form-page',
  imports: [ReactiveFormsModule, RouterLink, FieldError, Skeleton],
  templateUrl: './provider-form-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderFormPage {
  private readonly providers = inject(ProviderService);
  private readonly catalog = inject(ServiceCatalogService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly idParam = inject(ActivatedRoute).snapshot.paramMap.get('id');

  /** `null` when creating. */
  private readonly providerId = this.idParam === null ? null : Number(this.idParam);

  protected readonly isEditing = this.idParam !== null;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly isSubmitting = signal(false);
  protected readonly services = signal<readonly Service[]>([]);
  protected readonly form = new FormGroup<ProviderForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(30)] }),
    specialty: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(255)] }),
    is_active: new FormControl(true, { nonNullable: true }),
    service_ids: new FormControl<readonly number[]>([], { nonNullable: true }),
  });

  constructor() {
    if (this.providerId !== null && !Number.isInteger(this.providerId)) {
      void this.router.navigate(['/providers']);
      return;
    }

    this.load();
  }

  protected load(): void {
    this.status.set('loading');

    const provider$: Observable<Provider | null> =
      this.providerId === null ? of(null) : this.providers.get(this.providerId);

    forkJoin([this.catalog.fetch({ ...EMPTY_QUERY, perPage: CHECKLIST_SIZE }), provider$])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([services, provider]) => {
          this.services.set(services.data);
          if (provider !== null) {
            this.fill(provider);
          }
          this.status.set('ready');
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.notifications.error('This provider no longer exists.');
            void this.router.navigate(['/providers']);
          } else {
            this.status.set('error');
          }
        },
      });
  }

  protected isOffered(serviceId: number): boolean {
    return this.form.controls.service_ids.value.includes(serviceId);
  }

  protected toggleService(serviceId: number, offered: boolean): void {
    const control = this.form.controls.service_ids;
    const others = control.value.filter((id) => id !== serviceId);

    control.setValue(offered ? [...others, serviceId] : others);
    control.markAsDirty();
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
      this.providerId === null
        ? this.providers.create(input)
        : this.providers.update(this.providerId, input);

    this.isSubmitting.set(true);
    request
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (provider) => {
          this.notifications.success(
            `${provider.name} was ${this.isEditing ? 'updated' : 'created'}.`,
          );
          void this.router.navigate(['/providers']);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            applyServerErrors(this.form, readValidationErrors(error.error));
          }
        },
      });
  }

  private fill(provider: Provider): void {
    this.form.setValue({
      name: provider.name,
      email: provider.email,
      phone: provider.phone ?? '',
      specialty: provider.specialty ?? '',
      is_active: provider.is_active,
      service_ids: (provider.services ?? []).map((service) => service.id),
    });
  }

  private toInput(): ProviderInput {
    const value = this.form.getRawValue();

    return {
      name: value.name.trim(),
      email: value.email.trim(),
      phone: value.phone.trim() || null,
      specialty: value.specialty.trim() || null,
      is_active: value.is_active,
      service_ids: value.service_ids,
    };
  }
}
