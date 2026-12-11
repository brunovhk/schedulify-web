import { ParamMap, Params } from '@angular/router';
import { EMPTY_QUERY, ListQuery } from './pagination.model';

/** Reads a list query from URL parameters, ignoring anything malformed. */
export function readListQuery(params: ParamMap, relatedKey: string | null): ListQuery {
  return {
    page: positiveInteger(params.get('page')) ?? EMPTY_QUERY.page,
    search: params.get('search')?.trim() ?? '',
    isActive: readBoolean(params.get('is_active')),
    relatedId: relatedKey === null ? null : positiveInteger(params.get(relatedKey)),
  };
}

/** The inverse of `readListQuery`; defaults are left out to keep URLs short. */
export function writeListQuery(query: ListQuery, relatedKey: string | null): Params {
  return {
    page: query.page > 1 ? query.page : null,
    search: query.search === '' ? null : query.search,
    is_active: query.isActive,
    ...(relatedKey === null ? {} : { [relatedKey]: query.relatedId }),
  };
}

export function positiveInteger(value: string | null): number | null {
  return value !== null && /^[1-9]\d*$/.test(value) ? Number(value) : null;
}

function readBoolean(value: string | null): boolean | null {
  if (value === 'true') {
    return true;
  }

  return value === 'false' ? false : null;
}
