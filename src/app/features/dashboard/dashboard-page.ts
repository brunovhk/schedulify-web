import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { APP_TIME_ZONE, dayFromToday } from '../../shared/formatters';
import { AppointmentStatus, STATUS_LABELS } from '../../shared/models/appointment.model';
import { AppButton } from '../../shared/ui/button';
import { AppIcon } from '../../shared/ui/icon';
import { PageHeader } from '../../shared/ui/page-header';
import { StatCard } from '../../shared/ui/stat-card';
import { DashboardStore } from './dashboard-store';
import { SchedulePanel } from './schedule-panel';

const SHOWN_IN_HINT: readonly AppointmentStatus[] = [
  'scheduled',
  'confirmed',
  'completed',
  'no_show',
];

@Component({
  selector: 'app-dashboard-page',
  imports: [AppButton, AppIcon, DatePipe, PageHeader, RouterLink, SchedulePanel, StatCard],
  providers: [DashboardStore],
  templateUrl: './dashboard-page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage implements OnInit {
  protected readonly store = inject(DashboardStore);
  protected readonly timeZone = APP_TIME_ZONE;
  protected readonly today = dayFromToday();
  protected readonly tomorrow = dayFromToday(1);
  /** The date line under the heading; the day is read in the zone every time is shown in. */
  protected readonly todayDate = new Date(`${this.today}T12:00:00Z`);

  protected readonly todayHint = computed(() => {
    const counts = this.store.todayByStatus();
    const parts = SHOWN_IN_HINT.filter((status) => (counts[status] ?? 0) > 0).map(
      (status) => `${String(counts[status])} ${STATUS_LABELS[status].toLowerCase()}`,
    );

    return parts.length > 0 ? parts.join(' · ') : 'Nothing booked yet';
  });

  ngOnInit(): void {
    this.store.loadAll();
  }
}
