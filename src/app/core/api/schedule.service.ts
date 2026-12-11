import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';
import { ProviderSchedule, WorkingDayInput } from '../../shared/models/schedule.model';
import { apiUrl } from '../config/api.config';
import { unwrap } from './unwrap';

@Injectable({ providedIn: 'root' })
export class ScheduleService {
  private readonly http = inject(HttpClient);

  /** The weekly working hours of a provider, from Monday to Sunday; days off are absent. */
  get(providerId: number): Observable<readonly ProviderSchedule[]> {
    return this.http
      .get<ApiResource<readonly ProviderSchedule[]>>(
        apiUrl(`/providers/${String(providerId)}/schedules`),
      )
      .pipe(unwrap());
  }

  /** Replaces the whole week: weekdays that are left out become days off. */
  replace(
    providerId: number,
    days: readonly WorkingDayInput[],
  ): Observable<readonly ProviderSchedule[]> {
    return this.http
      .put<ApiResource<readonly ProviderSchedule[]>>(
        apiUrl(`/providers/${String(providerId)}/schedules`),
        { schedules: days },
      )
      .pipe(unwrap());
  }
}
