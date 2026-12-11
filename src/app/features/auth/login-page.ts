import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { safeReturnUrl } from '../../core/auth/return-url';
import { NotificationService } from '../../core/notifications/notification.service';
import { applyServerErrors } from '../../shared/forms/server-errors';
import { readValidationErrors } from '../../shared/models/api.model';

interface LoginForm {
  email: FormControl<string>;
  password: FormControl<string>;
}

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule],
  templateUrl: './login-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);

  protected readonly isSubmitting = signal(false);
  protected readonly form = new FormGroup<LoginForm>({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email, Validators.maxLength(255)],
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(255)],
    }),
  });

  protected errorFor(name: keyof LoginForm): string | null {
    const control = this.form.controls[name];

    if (!control.touched || control.errors === null) {
      return null;
    }

    const server: unknown = control.errors['server'];
    if (typeof server === 'string') {
      return server;
    }

    if (control.hasError('required')) {
      return 'This field is required.';
    }

    return control.hasError('email') ? 'Enter a valid email address.' : 'This value is too long.';
  }

  protected submit(): void {
    // Server errors describe the previous attempt: the API reports wrong credentials under
    // `email`, which would otherwise keep the form invalid after only the password changes.
    this.form.controls.email.updateValueAndValidity();
    this.form.controls.password.updateValueAndValidity();

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.notifications.dismiss();

    this.auth
      .login(this.form.getRawValue())
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: () => {
          const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
          void this.router.navigateByUrl(safeReturnUrl(returnUrl));
        },
        error: (error: unknown) => {
          // `422` is the only failure shown in the form; the interceptor reports the others.
          if (error instanceof HttpErrorResponse) {
            applyServerErrors(this.form, readValidationErrors(error.error));
          }
        },
      });
  }
}
