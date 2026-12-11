import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';
import { ListQuery, Paginated } from '../../shared/models/pagination.model';
import { Provider, ProviderInput } from '../../shared/models/provider.model';
import { apiUrl } from '../config/api.config';
import { ListStore } from './list-store';
import { toHttpParams } from './list-params';
import { unwrap } from './unwrap';

@Injectable({ providedIn: 'root' })
export class ProviderService {
  private readonly http = inject(HttpClient);

  /** State of the providers list screen. */
  readonly list = new ListStore<Provider>((query) => this.fetch(query));

  /** `query.relatedId` keeps only providers that offer that service. */
  fetch(query: ListQuery): Observable<Paginated<Provider>> {
    return this.http.get<Paginated<Provider>>(apiUrl('/providers'), {
      params: toHttpParams(query, 'service_id'),
    });
  }

  get(id: number): Observable<Provider> {
    return this.http.get<ApiResource<Provider>>(apiUrl(`/providers/${String(id)}`)).pipe(unwrap());
  }

  create(input: ProviderInput): Observable<Provider> {
    return this.http.post<ApiResource<Provider>>(apiUrl('/providers'), input).pipe(unwrap());
  }

  update(id: number, input: ProviderInput): Observable<Provider> {
    return this.http
      .patch<ApiResource<Provider>>(apiUrl(`/providers/${String(id)}`), input)
      .pipe(unwrap());
  }

  delete(id: number): Observable<void> {
    return this.http.delete<undefined>(apiUrl(`/providers/${String(id)}`));
  }
}
