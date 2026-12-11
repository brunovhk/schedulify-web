export interface PaginationMeta {
  readonly current_page: number;
  readonly from: number | null;
  readonly last_page: number;
  readonly per_page: number;
  readonly to: number | null;
  readonly total: number;
}

export interface Paginated<T> {
  readonly data: readonly T[];
  readonly meta: PaginationMeta;
}

/** What a list screen can ask for. `relatedId` filters by the other side of the provider-service link. */
export interface ListQuery {
  readonly page: number;
  readonly search: string;
  readonly isActive: boolean | null;
  readonly relatedId: number | null;
  /** Only for screens that need a whole collection, such as a checklist; not kept in the URL. */
  readonly perPage?: number;
}

export const EMPTY_QUERY: ListQuery = { page: 1, search: '', isActive: null, relatedId: null };
