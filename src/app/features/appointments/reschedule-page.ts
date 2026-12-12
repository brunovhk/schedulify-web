import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AppointmentService } from '../../core/api/appointment.service';
import { NotificationService } from '../../core/notifications/notification.service';
import { APP_TIME_ZONE, BOOKING_HORIZON_DAYS, dayFromToday } from '../../shared/formatters';
import { readErrorMessage } from '../../shared/models/api.model';
import { Appointment, canReschedule } from '../../shared/models/appointment.model';
import { DayPicker } from '../../shared/ui/day-picker';
import { FORM_SCREEN_UI } from '../../shared/ui/form-screen';
import { StatusBadge } from '../../shared/ui/status-badge';
import { SlotPicker } from './slot-picker';

const CONFLICT = 409;
const UNPROCESSABLE = 422;

@Component({
  selector: 'app-reschedule-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    RouterLink,
    DayPicker,
    FORM_SCREEN_UI,
    SlotPicker,
    StatusBadge,
  ],
  templateUrl: './reschedule-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReschedulePage {
  private readonly appointments = inject(AppointmentService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly appointmentId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  private readonly picker = viewChild(SlotPicker);

  protected readonly timeZone = APP_TIME_ZONE;
  protected readonly firstDay = dayFromToday();
  protected readonly lastDay = dayFromToday(BOOKING_HORIZON_DAYS);
  protected readonly appointment = signal<Appointment | null>(null);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly isSubmitting = signal(false);
  protected readonly slot = signal<string | null>(null);
  protected readonly slotTried = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly date = signal('');
  protected readonly dateControl = new FormControl('', { nonNullable: true });

  constructor() {
    if (!Number.isInteger(this.appointmentId)) {
      void this.router.navigate(['/appointments']);
      return;
    }

    this.dateControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => {
      this.date.set(value);
    });
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    this.appointments
      .get(this.appointmentId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (appointment) => {
          if (!canReschedule(appointment.status)) {
            this.notifications.error(
              `A ${appointment.status_label.toLowerCase()} appointment cannot be rescheduled.`,
            );
            void this.router.navigate(['/appointments']);
            return;
          }

          this.appointment.set(appointment);
          this.status.set('ready');
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.notifications.error('This appointment no longer exists.');
            void this.router.navigate(['/appointments']);
          } else {
            this.status.set('error');
          }
        },
      });
  }

  protected submit(): void {
    this.submitError.set(null);
    this.slotTried.set(true);

    const startsAt = this.slot();

    if (startsAt === null) {
      return;
    }

    this.isSubmitting.set(true);
    this.appointments
      .reschedule(this.appointmentId, startsAt)
      .pipe(
        finalize(() => {
          this.isSubmitting.set(false);
        }),
      )
      .subscribe({
        next: () => {
          this.notifications.success('The appointment was rescheduled.');
          void this.router.navigate(['/appointments']);
        },
        error: (error: unknown) => {
          if (!(error instanceof HttpErrorResponse)) {
            return;
          }
          if (error.status === CONFLICT) {
            this.picker()?.reload();
          }
          if (error.status === CONFLICT || error.status === UNPROCESSABLE) {
            this.submitError.set(readErrorMessage(error, 'The appointment could not be moved.'));
          }
        },
      });
  }
}
