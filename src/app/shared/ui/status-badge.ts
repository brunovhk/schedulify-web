import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { AppointmentStatus, STATUS_LABELS } from '../models/appointment.model';

const COLORS: Readonly<Record<AppointmentStatus, string>> = {
  scheduled: 'bg-blue-100 text-blue-800',
  confirmed: 'bg-green-100 text-green-800',
  completed: 'bg-slate-200 text-slate-700',
  cancelled: 'bg-red-100 text-red-800',
  no_show: 'bg-amber-100 text-amber-800',
};

/** An appointment status as a coloured label; the text carries the meaning, not the colour. */
@Component({
  selector: 'app-status-badge',
  template:
    '<span class="rounded px-2 py-0.5 text-xs font-medium" [class]="color()">{{ label() }}</span>',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusBadge {
  readonly status = input.required<AppointmentStatus>();

  protected readonly label = computed(() => STATUS_LABELS[this.status()]);
  protected readonly color = computed(() => COLORS[this.status()]);
}
