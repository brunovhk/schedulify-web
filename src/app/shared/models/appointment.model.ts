import { Client } from './client.model';
import { Provider } from './provider.model';
import { Service } from './service.model';

export const APPOINTMENT_STATUSES = [
  'scheduled',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const STATUS_LABELS: Readonly<Record<AppointmentStatus, string>> = {
  scheduled: 'Scheduled',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No-show',
};

const TRANSITIONS: Readonly<Record<AppointmentStatus, readonly AppointmentStatus[]>> = {
  scheduled: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled', 'no_show'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export function isAppointmentStatus(value: unknown): value is AppointmentStatus {
  return APPOINTMENT_STATUSES.some((status) => status === value);
}

/** The statuses an appointment may move to, mirroring the API's rules. */
export function allowedTransitions(status: AppointmentStatus): readonly AppointmentStatus[] {
  return TRANSITIONS[status];
}

/** Only appointments that still hold a time slot can be moved. */
export function canReschedule(status: AppointmentStatus): boolean {
  return status === 'scheduled' || status === 'confirmed';
}

/** Outcomes are recorded once the appointment has started. */
export function isOutcome(status: AppointmentStatus): boolean {
  return status === 'completed' || status === 'no_show';
}

export type AppointmentAction = 'confirm' | 'complete' | 'no_show' | 'cancel' | 'reschedule';

/**
 * What can be done with an appointment right now, in display order. The API enforces the same
 * rules; this only keeps buttons that would be refused out of the screen.
 */
export function availableActions(
  appointment: Pick<Appointment, 'status' | 'starts_at'>,
  isAdmin: boolean,
  now: number,
): readonly AppointmentAction[] {
  const next = allowedTransitions(appointment.status);
  const started = Date.parse(appointment.starts_at) <= now;
  const actions: AppointmentAction[] = [];

  if (next.includes('confirmed')) {
    actions.push('confirm');
  }
  if (next.includes('completed') && started) {
    actions.push('complete');
  }
  if (next.includes('no_show') && started && isAdmin) {
    actions.push('no_show');
  }
  if (next.includes('cancelled')) {
    actions.push('cancel');
  }
  if (canReschedule(appointment.status)) {
    actions.push('reschedule');
  }

  return actions;
}

export interface Appointment {
  readonly id: number;
  readonly status: AppointmentStatus;
  readonly status_label: string;
  /** ISO 8601, in UTC. */
  readonly starts_at: string;
  readonly ends_at: string;
  readonly duration_minutes: number;
  readonly notes: string | null;
  readonly provider: Provider;
  readonly service: Service;
  readonly client: Client;
  readonly created_at: string | null;
  readonly updated_at: string | null;
}

export interface NewAppointment {
  readonly provider_id: number;
  readonly service_id: number;
  readonly client_id: number;
  readonly starts_at: string;
  readonly notes: string | null;
}

export interface TimeSlot {
  readonly starts_at: string;
  readonly ends_at: string;
}

export interface Availability {
  readonly provider_id: number;
  readonly service_id: number;
  readonly date: string;
  readonly duration_minutes: number;
  readonly slots: readonly TimeSlot[];
}
