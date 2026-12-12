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

  /**
   * Changes one row on screen before the server has confirmed it. The returned function puts the
   * row back as it was, for when the change is refused; it does nothing if the rows were replaced
   * by a newer load in the meantime.
   */
  update(match: (item: T) => boolean, change: (item: T) => T): () => void {
    const before = this.itemsState();
    const index = before.findIndex(match);
    const original = before[index];

    if (original === undefined) {
      return () => undefined;
    }

    const changed = change(original);
    this.itemsState.set(before.map((item, position) => (position === index ? changed : item)));

    return () => {
      this.itemsState.update((items) => items.map((item) => (item === changed ? original : item)));
    };
  }

  cancel(): void {
    this.request?.unsubscribe();
    this.request = null;
  }
}
