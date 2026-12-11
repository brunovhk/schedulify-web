import { ParamMap, Params } from '@angular/router';
import { AppointmentStatus, isAppointmentStatus } from './appointment.model';
import { positiveInteger } from './list-query-params';

/** What the appointments list can filter by. `date` is a `YYYY-MM-DD` day. */
export interface AppointmentQuery {
  readonly page: number;
  readonly date: string | null;
  readonly providerId: number | null;
  readonly clientId: number | null;
  readonly status: AppointmentStatus | null;
  readonly perPage?: number;
}

export const EMPTY_APPOINTMENT_QUERY: AppointmentQuery = {
  page: 1,
  date: null,
  providerId: null,
  clientId: null,
  status: null,
};

export function readAppointmentQuery(params: ParamMap): AppointmentQuery {
  const date = params.get('date');
  const status = params.get('status');

  return {
    page: positiveInteger(params.get('page')) ?? 1,
    date: date !== null && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    providerId: positiveInteger(params.get('provider_id')),
    clientId: positiveInteger(params.get('client_id')),
    status: isAppointmentStatus(status) ? status : null,
  };
}

/** The inverse of `readAppointmentQuery`; defaults are left out to keep URLs short. */
export function writeAppointmentQuery(query: AppointmentQuery): Params {
  return {
    page: query.page > 1 ? query.page : null,
    date: query.date,
    provider_id: query.providerId,
    client_id: query.clientId,
    status: query.status,
  };
}
