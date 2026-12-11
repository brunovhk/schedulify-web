import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';
import { AppointmentQuery } from '../../shared/models/appointment-query';
import {
  Appointment,
  AppointmentStatus,
  Availability,
  NewAppointment,
} from '../../shared/models/appointment.model';
import { Paginated } from '../../shared/models/pagination.model';
import { apiUrl } from '../config/api.config';
import { ListStore } from './list-store';
import { unwrap } from './unwrap';

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  private readonly http = inject(HttpClient);

  /** State of the appointments list screen. */
  readonly list = new ListStore<Appointment, AppointmentQuery>((query) => this.fetch(query));

  fetch(query: AppointmentQuery): Observable<Paginated<Appointment>> {
    let params = new HttpParams().set('page', query.page);

    if (query.perPage !== undefined) {
      params = params.set('per_page', query.perPage);
    }
    if (query.date !== null) {
      params = params.set('date', query.date);
    }
    if (query.providerId !== null) {
      params = params.set('provider_id', query.providerId);
    }
    if (query.clientId !== null) {
      params = params.set('client_id', query.clientId);
    }
    if (query.status !== null) {
      params = params.set('status', query.status);
    }

    return this.http.get<Paginated<Appointment>>(apiUrl('/appointments'), { params });
  }

  get(id: number): Observable<Appointment> {
    return this.http
      .get<ApiResource<Appointment>>(apiUrl(`/appointments/${String(id)}`))
      .pipe(unwrap());
  }

  book(input: NewAppointment): Observable<Appointment> {
    return this.http.post<ApiResource<Appointment>>(apiUrl('/appointments'), input).pipe(unwrap());
  }

  updateStatus(id: number, status: AppointmentStatus): Observable<Appointment> {
    return this.http
      .patch<ApiResource<Appointment>>(apiUrl(`/appointments/${String(id)}/status`), { status })
      .pipe(unwrap());
  }

  reschedule(id: number, startsAt: string): Observable<Appointment> {
    return this.http
      .patch<ApiResource<Appointment>>(apiUrl(`/appointments/${String(id)}/reschedule`), {
        starts_at: startsAt,
      })
      .pipe(unwrap());
  }

  /** The open slots of a provider for a service on a `YYYY-MM-DD` day. */
  availability(providerId: number, serviceId: number, date: string): Observable<Availability> {
    return this.http
      .get<ApiResource<Availability>>(apiUrl(`/providers/${String(providerId)}/availability`), {
        params: { date, service_id: serviceId },
      })
      .pipe(unwrap());
  }
}
