import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AppointmentStatus, STATUS_LABELS } from '../models/appointment.model';
import { Badge, BadgeTone } from './badge';

const TONES: Readonly<Record<AppointmentStatus, BadgeTone>> = {
  scheduled: 'info',
  confirmed: 'success',
  completed: 'neutral',
  cancelled: 'danger',
  no_show: 'warning',
};

/** An appointment status as a badge; the text carries the meaning, not the colour. */
@Component({
  selector: 'app-status-badge',
  imports: [Badge],
  template: '<app-badge [tone]="tone()">{{ label() }}</app-badge>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadge {
  readonly status = input.required<AppointmentStatus>();

  protected readonly label = computed(() => STATUS_LABELS[this.status()]);
  protected readonly tone = computed(() => TONES[this.status()]);
}
