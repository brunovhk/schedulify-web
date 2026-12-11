import { map, OperatorFunction } from 'rxjs';
import { ApiResource } from '../../shared/models/api.model';

/** Extracts `data` from the `{ data: ... }` envelope of single-resource responses. */
export function unwrap<T>(): OperatorFunction<ApiResource<T>, T> {
  return map((response) => response.data);
}
