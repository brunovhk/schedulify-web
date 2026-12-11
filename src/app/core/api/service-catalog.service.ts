import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';
import { ListQuery, Paginated } from '../../shared/models/pagination.model';
import { Service, ServiceInput } from '../../shared/models/service.model';
import { apiUrl } from '../config/api.config';
import { ListStore } from './list-store';
import { toHttpParams } from './list-params';
import { unwrap } from './unwrap';

@Injectable({ providedIn: 'root' })
export class ServiceCatalogService {
  private readonly http = inject(HttpClient);

  /** State of the services list screen. */
  readonly list = new ListStore<Service>((query) => this.fetch(query));

  /** `query.relatedId` keeps only services offered by that provider. */
  fetch(query: ListQuery): Observable<Paginated<Service>> {
    return this.http.get<Paginated<Service>>(apiUrl('/services'), {
      params: toHttpParams(query, 'provider_id'),
    });
  }

  get(id: number): Observable<Service> {
    return this.http.get<ApiResource<Service>>(apiUrl(`/services/${String(id)}`)).pipe(unwrap());
  }

  create(input: ServiceInput): Observable<Service> {
    return this.http.post<ApiResource<Service>>(apiUrl('/services'), input).pipe(unwrap());
  }

  update(id: number, input: ServiceInput): Observable<Service> {
    return this.http
      .patch<ApiResource<Service>>(apiUrl(`/services/${String(id)}`), input)
      .pipe(unwrap());
  }

  delete(id: number): Observable<void> {
    return this.http.delete<undefined>(apiUrl(`/services/${String(id)}`));
  }
}
