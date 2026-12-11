import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { ManagedList } from '../../core/api/managed-list';
import { ProviderService } from '../../core/api/provider.service';
import { ServiceCatalogService } from '../../core/api/service-catalog.service';
import { AuthService } from '../../core/auth/auth.service';
import { CURRENCY_CODE, formatDuration } from '../../shared/formatters';
import { EMPTY_QUERY } from '../../shared/models/pagination.model';
import { Provider } from '../../shared/models/provider.model';
import { Service } from '../../shared/models/service.model';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Pagination } from '../../shared/ui/pagination';
import { Skeleton } from '../../shared/ui/skeleton';
import { CurrencyPipe } from '@angular/common';

const FILTER_OPTIONS_SIZE = 100;

@Component({
  selector: 'app-service-list-page',
  imports: [ReactiveFormsModule, RouterLink, CurrencyPipe, ConfirmDialog, Pagination, Skeleton],
  templateUrl: './service-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServiceListPage {
  private readonly catalog = inject(ServiceCatalogService);
  private readonly providers = inject(ProviderService);

  protected readonly auth = inject(AuthService);
  protected readonly currency = CURRENCY_CODE;
  protected readonly formatDuration = formatDuration;
  protected readonly screen = new ManagedList<Service>({
    store: this.catalog.list,
    relatedKey: 'provider_id',
    noun: 'service',
    nameOf: (service) => service.name,
    remove: (service) => this.catalog.delete(service.id),
  });

  /** Choices of the provider filter; the list still works if they cannot be loaded. */
  protected readonly providerOptions = toSignal(
    this.providers.fetch({ ...EMPTY_QUERY, perPage: FILTER_OPTIONS_SIZE }).pipe(
      map((page) => page.data),
      catchError(() => of<readonly Provider[]>([])),
    ),
    { initialValue: [] },
  );

  protected onStatusChange(value: string): void {
    this.screen.show({ isActive: value === '' ? null : value === 'true', page: 1 });
  }

  protected onProviderChange(value: string): void {
    this.screen.show({ relatedId: value === '' ? null : Number(value), page: 1 });
  }

  protected statusValue(): string {
    const isActive = this.screen.query().isActive;

    return isActive === null ? '' : String(isActive);
  }

  protected providerValue(): string {
    return String(this.screen.query().relatedId ?? '');
  }

  protected deleteMessage(): string {
    const name = this.screen.deleteTarget()?.name ?? '';

    return `Delete ${name}? This cannot be undone. A service with appointments cannot be deleted; deactivate it instead.`;
  }
}
