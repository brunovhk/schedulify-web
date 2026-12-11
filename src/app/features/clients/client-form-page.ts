import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { ClientService } from '../../core/api/client.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { applyServerErrors, revalidate } from '../../shared/forms/server-errors';
import { readValidationErrors } from '../../shared/models/api.model';
import { Client, ClientInput } from '../../shared/models/client.model';
import { FieldError } from '../../shared/ui/field-error';
import { Skeleton } from '../../shared/ui/skeleton';

interface ClientForm {
  name: FormControl<string>;
  email: FormControl<string>;
  phone: FormControl<string>;
  notes: FormControl<string>;
}

@Component({
  selector: 'app-client-form-page',
  imports: [ReactiveFormsModule, RouterLink, FieldError, Skeleton],
  templateUrl: './client-form-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientFormPage {
  private readonly clients = inject(ClientService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly idParam = inject(ActivatedRoute).snapshot.paramMap.get('id');

  /** `null` when creating. */
  private readonly clientId = this.idParam === null ? null : Number(this.idParam);

  protected readonly isEditing = this.idParam !== null;
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly isSubmitting = signal(false);
  protected readonly form = new FormGroup<ClientForm>({
    name: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    phone: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(30)] }),
    notes: new FormControl('', { nonNullable: true, validators: [Validators.maxLength(2000)] }),
  });

  constructor() {
    if (this.clientId !== null && !Number.isInteger(this.clientId)) {
      void this.router.navigate(['/clients']);
      return;
    }

    this.load();
  }

  protected load(): void {
    if (this.clientId === null) {
      this.status.set('ready');
      return;
    }

    this.status.set('loading');
    this.clients
      .get(this.clientId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => {
          this.fill(client);
          this.status.set('ready');
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.notifications.error('This client no longer exists.');
            void this.router.navigate(['/clients']);
          } else {
            this.status.set('error');
          }
        },
      });
  }

  protected submit(): void {
    revalidate(this.form);

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const input = this.toInput();
    const request =
      this.clientId === null
        ? this.clients.create(input)
        : this.clients.update(this.clientId, input);

    this.isSubmitting.set(true);
    request
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (client) => {
          this.notifications.success(
            `${client.name} was ${this.isEditing ? 'updated' : 'created'}.`,
          );
          void this.router.navigate(['/clients']);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            applyServerErrors(this.form, readValidationErrors(error.error));
          }
        },
      });
  }

  private fill(client: Client): void {
    this.form.setValue({
      name: client.name,
      email: client.email,
      phone: client.phone ?? '',
      notes: client.notes ?? '',
    });
  }

  private toInput(): ClientInput {
    const value = this.form.getRawValue();

    return {
      name: value.name.trim(),
      email: value.email.trim(),
      phone: value.phone.trim() || null,
      notes: value.notes.trim() || null,
    };
  }
}
