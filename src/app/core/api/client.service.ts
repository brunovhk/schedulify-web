import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';
import { Client, ClientInput } from '../../shared/models/client.model';
import { ListQuery, Paginated } from '../../shared/models/pagination.model';
import { apiUrl } from '../config/api.config';
import { toHttpParams } from './list-params';
import { ListStore } from './list-store';
import { unwrap } from './unwrap';

@Injectable({ providedIn: 'root' })
export class ClientService {
  private readonly http = inject(HttpClient);

  /** State of the clients list screen. */
  readonly list = new ListStore<Client>((query) => this.fetch(query));

  /** Clients have no status or related filter: only `page`, `perPage` and `search` apply. */
  fetch(query: ListQuery): Observable<Paginated<Client>> {
    return this.http.get<Paginated<Client>>(apiUrl('/clients'), {
      params: toHttpParams({ ...query, isActive: null }, null),
    });
  }

  get(id: number): Observable<Client> {
    return this.http.get<ApiResource<Client>>(apiUrl(`/clients/${String(id)}`)).pipe(unwrap());
  }

  create(input: ClientInput): Observable<Client> {
    return this.http.post<ApiResource<Client>>(apiUrl('/clients'), input).pipe(unwrap());
  }

  update(id: number, input: ClientInput): Observable<Client> {
    return this.http
      .patch<ApiResource<Client>>(apiUrl(`/clients/${String(id)}`), input)
      .pipe(unwrap());
  }

  delete(id: number): Observable<void> {
    return this.http.delete<undefined>(apiUrl(`/clients/${String(id)}`));
  }
}
