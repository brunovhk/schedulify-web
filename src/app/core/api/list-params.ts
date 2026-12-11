import { HttpParams } from '@angular/common/http';
import { ListQuery } from '../../shared/models/pagination.model';

/** Builds the query string shared by the list endpoints; `relatedKey` is null when there is no related filter. */
export function toHttpParams(query: ListQuery, relatedKey: string | null): HttpParams {
  let params = new HttpParams().set('page', query.page);

  if (query.perPage !== undefined) {
    params = params.set('per_page', query.perPage);
  }
  if (query.search !== '') {
    params = params.set('search', query.search);
  }
  if (query.isActive !== null) {
    // The API's `boolean` rule accepts 1 and 0, but not the words true and false.
    params = params.set('is_active', query.isActive ? 1 : 0);
  }
  if (relatedKey !== null && query.relatedId !== null) {
    params = params.set(relatedKey, query.relatedId);
  }

  return params;
}
