import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ClientService } from '../../core/api/client.service';
import { ManagedList } from '../../core/api/managed-list';
import { AuthService } from '../../core/auth/auth.service';
import { Client } from '../../shared/models/client.model';
import { ConfirmDialog } from '../../shared/ui/confirm-dialog';
import { Pagination } from '../../shared/ui/pagination';
import { Skeleton } from '../../shared/ui/skeleton';

@Component({
  selector: 'app-client-list-page',
  imports: [ReactiveFormsModule, RouterLink, ConfirmDialog, Pagination, Skeleton],
  templateUrl: './client-list-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientListPage {
  private readonly clients = inject(ClientService);

  protected readonly auth = inject(AuthService);
  protected readonly screen = new ManagedList<Client>({
    store: this.clients.list,
    relatedKey: null,
    noun: 'client',
    nameOf: (client) => client.name,
    remove: (client) => this.clients.delete(client.id),
  });

  protected deleteMessage(): string {
    const name = this.screen.deleteTarget()?.name ?? '';

    return `Delete ${name}? This cannot be undone. A client with appointments cannot be deleted.`;
  }
}
