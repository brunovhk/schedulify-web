import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { catchError, map, Observable, of, startWith, switchMap } from 'rxjs';
import { AppointmentService } from '../../core/api/appointment.service';
import { APP_TIME_ZONE } from '../../shared/formatters';
import { readErrorMessage } from '../../shared/models/api.model';
import { TimeSlot } from '../../shared/models/appointment.model';
import { AppButton } from '../../shared/ui/button';
import { AppIcon } from '../../shared/ui/icon';

interface SlotState {
  readonly status: 'idle' | 'loading' | 'ready' | 'error';
  readonly slots: readonly TimeSlot[];
  readonly message: string;
}

interface SlotGroup {
  readonly label: 'Morning' | 'Afternoon' | 'Evening';
  readonly slots: readonly TimeSlot[];
}

const NOON = 12;
const EVENING = 17;

function partOfDay(slot: TimeSlot): SlotGroup['label'] {
  // Times are shown in UTC, so the part of the day is read in UTC too.
  const hour = new Date(slot.starts_at).getUTCHours();

  return hour < NOON ? 'Morning' : hour < EVENING ? 'Afternoon' : 'Evening';
}

const IDLE: SlotState = { status: 'idle', slots: [], message: '' };
const LOADING: SlotState = { status: 'loading', slots: [], message: '' };

/**
 * Lists the open times of a provider for a service on a day and lets the user pick one.
 * `selected` is the chosen `starts_at`; it is cleared whenever the options change.
 */
@Component({
  selector: 'app-slot-picker',
  imports: [DatePipe, AppButton, AppIcon],
  templateUrl: './slot-picker.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlotPicker {
  private readonly appointments = inject(AppointmentService);
  private readonly refresh = signal(0);

  readonly providerId = input.required<number | null>();
  readonly serviceId = input.required<number | null>();
  readonly date = input.required<string | null>();
  readonly selected = model<string | null>(null);

  protected readonly timeZone = APP_TIME_ZONE;
  protected readonly state = signal<SlotState>(IDLE);

  /** The open times grouped by part of the day; empty groups are left out. */
  protected readonly groups = computed((): readonly SlotGroup[] => {
    const slots = this.state().slots;
    const labels: readonly SlotGroup['label'][] = ['Morning', 'Afternoon', 'Evening'];

    return labels
      .map((label) => ({ label, slots: slots.filter((slot) => partOfDay(slot) === label) }))
      .filter((group) => group.slots.length > 0);
  });

  constructor() {
    const request = computed(() => ({
      providerId: this.providerId(),
      serviceId: this.serviceId(),
      date: this.date(),
      refresh: this.refresh(),
    }));

    toObservable(request)
      .pipe(
        switchMap(({ providerId, serviceId, date }) => this.load(providerId, serviceId, date)),
        takeUntilDestroyed(),
      )
      .subscribe((state) => {
        this.state.set(state);
        this.selected.set(null);
      });
  }

  /** Loads the times again, for instance after a booking was refused because one was taken. */
  reload(): void {
    this.refresh.update((count) => count + 1);
  }

  protected choose(slot: TimeSlot): void {
    this.selected.set(slot.starts_at);
  }

  private load(
    providerId: number | null,
    serviceId: number | null,
    date: string | null,
  ): Observable<SlotState> {
    if (providerId === null || serviceId === null || date === null || date === '') {
      return of(IDLE);
    }

    return this.appointments.availability(providerId, serviceId, date).pipe(
      map((availability): SlotState => ({
        status: 'ready',
        slots: availability.slots,
        message: '',
      })),
      catchError((error: unknown) =>
        of<SlotState>({
          status: 'error',
          slots: [],
          message: readErrorMessage(error, 'The available times could not be loaded.'),
        }),
      ),
      startWith(LOADING),
    );
  }
}
