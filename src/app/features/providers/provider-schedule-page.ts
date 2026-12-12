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
import { FormArray, FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, forkJoin } from 'rxjs';
import { ProviderService } from '../../core/api/provider.service';
import { ScheduleService } from '../../core/api/schedule.service';
import { AuthService } from '../../core/auth/auth.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { workingDay } from '../../shared/forms/working-day';
import { readErrorMessage, readValidationErrors } from '../../shared/models/api.model';
import { Provider } from '../../shared/models/provider.model';
import { ProviderSchedule, WEEKDAYS, WorkingDayInput } from '../../shared/models/schedule.model';
import { FORM_SCREEN_UI } from '../../shared/ui/form-screen';

interface DayForm {
  enabled: FormControl<boolean>;
  start_time: FormControl<string>;
  end_time: FormControl<string>;
  break_start: FormControl<string>;
  break_end: FormControl<string>;
}

interface ScheduleForm {
  days: FormArray<FormGroup<DayForm>>;
}

const DEFAULT_START = '09:00';
const DEFAULT_END = '17:00';
const CONFLICT = 409;

/** Weekly working hours of a provider; everyone can read them, administrators can change them. */
@Component({
  selector: 'app-provider-schedule-page',
  imports: [ReactiveFormsModule, RouterLink, FORM_SCREEN_UI],
  templateUrl: './provider-schedule-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderSchedulePage {
  private readonly providers = inject(ProviderService);
  private readonly schedules = inject(ScheduleService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly providerId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));

  protected readonly canEdit = inject(AuthService).isAdmin;
  protected readonly weekdays = WEEKDAYS;
  protected readonly timeFields = [
    { control: 'start_time', suffix: 'start', label: 'Starts' },
    { control: 'end_time', suffix: 'end', label: 'Ends' },
    { control: 'break_start', suffix: 'break-start', label: 'Break starts' },
    { control: 'break_end', suffix: 'break-end', label: 'Break ends' },
  ] as const;
  protected readonly description = computed(
    () =>
      'Hours are the same every week and are shown in UTC, like every other time in the application.' +
      (this.canEdit() ? '' : ' Only administrators can change them.'),
  );
  protected readonly provider = signal<Provider | null>(null);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly isSubmitting = signal(false);
  /** A problem with the schedule as a whole, such as upcoming appointments left outside it. */
  protected readonly formError = signal<string | null>(null);
  protected readonly form = new FormGroup<ScheduleForm>({
    days: new FormArray(WEEKDAYS.map(() => this.newDay())),
  });

  constructor() {
    if (!Number.isInteger(this.providerId)) {
      void this.router.navigate(['/providers']);
      return;
    }

    this.load();
  }

  protected get days(): FormArray<FormGroup<DayForm>> {
    return this.form.controls.days;
  }

  protected load(): void {
    this.status.set('loading');

    forkJoin([this.providers.get(this.providerId), this.schedules.get(this.providerId)])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([provider, schedule]) => {
          this.provider.set(provider);
          this.fill(schedule);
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

  protected submit(): void {
    this.formError.set(null);
    // Server messages describe the previous attempt; validating again clears them.
    this.days.controls.forEach((day) => {
      day.updateValueAndValidity();
    });

    if (this.days.invalid) {
      this.days.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);
    this.schedules
      .replace(this.providerId, this.toInput())
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: (schedule) => {
          this.fill(schedule);
          this.notifications.success('Working hours were saved.');
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse) {
            this.showServerErrors(error);
          }
        },
      });
  }

  private newDay(): FormGroup<DayForm> {
    return new FormGroup<DayForm>(
      {
        enabled: new FormControl(false, { nonNullable: true }),
        start_time: new FormControl(DEFAULT_START, { nonNullable: true }),
        end_time: new FormControl(DEFAULT_END, { nonNullable: true }),
        break_start: new FormControl('', { nonNullable: true }),
        break_end: new FormControl('', { nonNullable: true }),
      },
      { validators: workingDay },
    );
  }

  private fill(schedule: readonly ProviderSchedule[]): void {
    WEEKDAYS.forEach((weekday, index) => {
      const entry = schedule.find((day) => day.day_of_week === weekday.number);

      this.days.at(index).setValue({
        enabled: entry !== undefined,
        start_time: entry?.start_time ?? DEFAULT_START,
        end_time: entry?.end_time ?? DEFAULT_END,
        break_start: entry?.break_start ?? '',
        break_end: entry?.break_end ?? '',
      });
    });

    this.form.markAsPristine();
    if (!this.canEdit()) {
      this.form.disable();
    }
  }

  private toInput(): readonly WorkingDayInput[] {
    return WEEKDAYS.flatMap((weekday, index) => {
      const day = this.days.at(index).getRawValue();

      return day.enabled
        ? [
            {
              day_of_week: weekday.number,
              start_time: day.start_time,
              end_time: day.end_time,
              break_start: day.break_start || null,
              break_end: day.break_end || null,
            },
          ]
        : [];
    });
  }

  /**
   * Field errors are keyed by position in the submitted list (`schedules.1.end_time`), which
   * only holds the enabled days, so the position is mapped back to the weekday it came from.
   */
  private showServerErrors(error: HttpErrorResponse): void {
    if (error.status === CONFLICT) {
      this.formError.set(readErrorMessage(error, 'The new hours conflict with appointments.'));
      return;
    }

    const submitted = this.days.controls.filter((day) => day.controls.enabled.value);
    const general: string[] = [];

    for (const [field, messages] of Object.entries(readValidationErrors(error.error))) {
      const position = /^schedules\.(\d+)\./.exec(field)?.[1];
      const day = position === undefined ? undefined : submitted[Number(position)];

      if (day === undefined) {
        general.push(messages[0] ?? '');
      } else {
        day.setErrors({ message: messages[0] });
        day.markAllAsTouched();
      }
    }

    if (general.length > 0) {
      this.formError.set(general.join(' '));
    }
  }
}
