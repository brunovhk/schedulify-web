import { computed, signal } from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import { ListQuery, Paginated, PaginationMeta } from '../../shared/models/pagination.model';

export type ListStatus = 'idle' | 'loading' | 'loaded' | 'error';

/** Signal-based state of one paginated list; a new load cancels the one in flight. */
export class ListStore<T, Q = ListQuery> {
  private readonly itemsState = signal<readonly T[]>([]);
  private readonly metaState = signal<PaginationMeta | null>(null);
  private readonly statusState = signal<ListStatus>('idle');
  private readonly fetchPage: (query: Q) => Observable<Paginated<T>>;
  private request: Subscription | null = null;

  readonly items = this.itemsState.asReadonly();
  readonly meta = this.metaState.asReadonly();
  readonly status = this.statusState.asReadonly();
  readonly isLoading = computed(() => this.statusState() === 'loading');
  /**
   * A load that replaces rows already on screen. The screens keep showing those rows (dimmed)
   * instead of swapping them for placeholders, so a new page or filter does not make the list blink.
   */
  readonly isRefreshing = computed(() => this.isLoading() && this.metaState() !== null);
  /** `status`, except that a refresh reads as `loaded`: the previous rows are still the content. */
  readonly view = computed((): ListStatus => (this.isRefreshing() ? 'loaded' : this.statusState()));

  constructor(fetchPage: (query: Q) => Observable<Paginated<T>>) {
    this.fetchPage = fetchPage;
  }

  load(query: Q): void {
    this.cancel();
    this.statusState.set('loading');

    this.request = this.fetchPage(query).subscribe({
      next: (page) => {
        this.itemsState.set(page.data);
        this.metaState.set(page.meta);
        this.statusState.set('loaded');
      },
      error: () => {
        // What was on screen is out of date now; a retry starts from placeholders again.
        this.metaState.set(null);
        this.statusState.set('error');
      },
    });
  }

  cancel(): void {
    this.request?.unsubscribe();
    this.request = null;
  }
}
