import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AppointmentService } from '../../core/api/appointment.service';
import { ClientService } from '../../core/api/client.service';
import { ListStore } from '../../core/api/list-store';
import { NotificationService } from '../../core/notifications/notification.service';
import { APP_TIME_ZONE } from '../../shared/formatters';
import { AppointmentQuery, EMPTY_APPOINTMENT_QUERY } from '../../shared/models/appointment-query';
import { Appointment } from '../../shared/models/appointment.model';
import { Client } from '../../shared/models/client.model';
import { Pagination } from '../../shared/ui/pagination';
import { Skeleton } from '../../shared/ui/skeleton';
import { StatusBadge } from '../../shared/ui/status-badge';

@Component({
  selector: 'app-client-detail-page',
  imports: [DatePipe, RouterLink, Pagination, Skeleton, StatusBadge],
  templateUrl: './client-detail-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClientDetailPage implements OnInit {
  private readonly clients = inject(ClientService);
  private readonly appointments = inject(AppointmentService);
  private readonly router = inject(Router);
  private readonly notifications = inject(NotificationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly clientId = Number(inject(ActivatedRoute).snapshot.paramMap.get('id'));
  private page = 1;

  protected readonly timeZone = APP_TIME_ZONE;
  protected readonly client = signal<Client | null>(null);
  protected readonly status = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly history = new ListStore<Appointment, AppointmentQuery>((query) =>
    this.appointments.fetch(query),
  );

  ngOnInit(): void {
    if (!Number.isInteger(this.clientId)) {
      void this.router.navigate(['/clients']);
      return;
    }

    this.destroyRef.onDestroy(() => {
      this.history.cancel();
    });
    this.load();
  }

  protected load(): void {
    this.status.set('loading');
    this.clients
      .get(this.clientId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (client) => {
          this.client.set(client);
          this.status.set('ready');
          this.showHistory(1);
        },
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.notifications.error('This client no longer exists.');
            void this.router.navigate(['/clients']);
          } else {
            this.status.set('error');
          }
        },
      });
  }

  protected showHistory(page: number): void {
    this.page = page;
    this.history.load({ ...EMPTY_APPOINTMENT_QUERY, clientId: this.clientId, page: this.page });
  }
}
