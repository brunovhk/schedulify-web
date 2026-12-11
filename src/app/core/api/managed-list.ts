import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, finalize, Observable } from 'rxjs';
import { readErrorMessage } from '../../shared/models/api.model';
import { readListQuery, writeListQuery } from '../../shared/models/list-query-params';
import { EMPTY_QUERY, ListQuery } from '../../shared/models/pagination.model';
import { NotificationService } from '../notifications/notification.service';
import { ListStore } from './list-store';

const SEARCH_DEBOUNCE_MS = 300;

export interface ManagedListOptions<T> {
  readonly store: ListStore<T>;
  /** URL and API parameter that filters by the related resource; null when there is none. */
  readonly relatedKey: string | null;
  /** Singular name used in messages, for example `provider`. */
  readonly noun: string;
  readonly nameOf: (item: T) => string;
  readonly remove: (item: T) => Observable<void>;
}

/**
 * Behaviour shared by the list screens: the query lives in the URL, searching is debounced,
 * and deleting asks for confirmation. Create it in a field initializer (it injects).
 */
export class ManagedList<T> {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly notifications = inject(NotificationService);
  private readonly options: ManagedListOptions<T>;

  readonly store: ListStore<T>;
  readonly query = signal<ListQuery>(EMPTY_QUERY);
  readonly search = new FormControl('', { nonNullable: true });
  readonly deleteTarget = signal<T | null>(null);
  readonly isDeleting = signal(false);

  constructor(options: ManagedListOptions<T>) {
    this.options = options;
    this.store = options.store;

    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const query = readListQuery(params, options.relatedKey);

      this.query.set(query);
      this.search.setValue(query.search, { emitEvent: false });
      this.store.load(query);
    });

    this.search.valueChanges
      .pipe(debounceTime(SEARCH_DEBOUNCE_MS), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((search) => {
        this.show({ search: search.trim(), page: 1 }, true);
      });

    inject(DestroyRef).onDestroy(() => {
      this.store.cancel();
    });
  }

  get hasFilters(): boolean {
    const { search, isActive, relatedId } = this.query();

    return search !== '' || isActive !== null || relatedId !== null;
  }

  show(change: Partial<ListQuery>, replaceUrl = false): void {
    const query = { ...this.query(), ...change };

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: writeListQuery(query, this.options.relatedKey),
      replaceUrl,
    });
  }

  reload(): void {
    this.store.load(this.query());
  }

  askDelete(item: T): void {
    this.deleteTarget.set(item);
  }

  cancelDelete(): void {
    if (!this.isDeleting()) {
      this.deleteTarget.set(null);
    }
  }

  confirmDelete(): void {
    const target = this.deleteTarget();

    if (target === null) {
      return;
    }

    this.isDeleting.set(true);
    this.options
      .remove(target)
      .pipe(
        finalize(() => {
          this.isDeleting.set(false);
          this.deleteTarget.set(null);
        }),
      )
      .subscribe({
        next: () => {
          this.notifications.success(`${this.options.nameOf(target)} was deleted.`);
          this.afterDelete();
        },
        error: (error: unknown) => {
          this.reportDeleteFailure(error);
        },
      });
  }

  /** Leaving a page empty would show nothing, so step back one page instead. */
  private afterDelete(): void {
    const { page } = this.query();

    if (this.store.items().length === 1 && page > 1) {
      this.show({ page: page - 1 });
    } else {
      this.reload();
    }
  }

  /** `403`, `429` and server failures are already reported by the error interceptor. */
  private reportDeleteFailure(error: unknown): void {
    if (!(error instanceof HttpErrorResponse)) {
      return;
    }

    if (error.status === 409) {
      this.notifications.error(
        readErrorMessage(error, `This ${this.options.noun} is in use and cannot be deleted.`),
      );
    } else if (error.status === 404) {
      this.notifications.error(`This ${this.options.noun} no longer exists.`);
      this.reload();
    }
  }
}
