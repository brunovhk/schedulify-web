import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ManagedList } from '../../core/api/managed-list';
import { ProviderService } from '../../core/api/provider.service';
import { AuthService } from '../../core/auth/auth.service';
import { Provider } from '../../shared/models/provider.model';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Pagination } from '../../shared/ui/pagination';
import { Skeleton } from '../../shared/ui/skeleton';
import { ReactiveFormsModule } from '@angular/forms';

@Component({
  selector: 'app-provider-list-page',
  imports: [ReactiveFormsModule, RouterLink, ConfirmDialog, Pagination, Skeleton],
  templateUrl: './provider-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderListPage {
  private readonly providers = inject(ProviderService);

  protected readonly auth = inject(AuthService);
  protected readonly screen = new ManagedList<Provider>({
    store: this.providers.list,
    relatedKey: 'service_id',
    noun: 'provider',
    nameOf: (provider) => provider.name,
    remove: (provider) => this.providers.delete(provider.id),
  });

  protected onStatusChange(value: string): void {
    this.screen.show({ isActive: value === '' ? null : value === 'true', page: 1 });
  }

  protected deleteMessage(): string {
    const name = this.screen.deleteTarget()?.name ?? '';

    return `Delete ${name}? This cannot be undone. A provider with appointments cannot be deleted; deactivate it instead.`;
  }

  protected statusValue(): string {
    const isActive = this.screen.query().isActive;

    return isActive === null ? '' : String(isActive);
  }
}
