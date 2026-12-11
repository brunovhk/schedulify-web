import { computed, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { ListQuery, Paginated, PaginationMeta } from '../../shared/models/pagination.model';

export type ListStatus = 'idle' | 'loading' | 'loaded' | 'error';

/** Signal-based state of one paginated list; a new load cancels the one in flight. */
export class ListStore<T> {
  private readonly itemsState = signal<readonly T[]>([]);
  private readonly metaState = signal<PaginationMeta | null>(null);
  private readonly statusState = signal<ListStatus>('idle');
  private readonly fetchPage: (query: ListQuery) => Observable<Paginated<T>>;
  private request: Subscription | null = null;

  readonly items = this.itemsState.asReadonly();
  readonly meta = this.metaState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly isLoading = computed(() => this.statusState() === 'loading');

  constructor(fetchPage: (query: ListQuery) => Observable<Paginated<T>>) {
    this.fetchPage = fetchPage;
  }

  load(query: ListQuery): void {
    this.cancel();
    this.statusState.set('loading');

    this.request = this.fetchPage(query).subscribe({
      next: (page) => {
        this.itemsState.set(page.data);
        this.metaState.set(page.meta);
        this.statusState.set('loaded');
      },
      error: () => {
        this.statusState.set('error');
      },
    });
  }

  cancel(): void {
    this.request?.unsubscribe();
    this.request = null;
  }
}
