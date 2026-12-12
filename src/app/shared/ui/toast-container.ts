import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NotificationService } from '../../core/notifications/notification.service';
import { AppIcon } from './icon';

@Component({
  selector: 'app-toast-container',
  imports: [AppIcon],
  templateUrl: './toast-container.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastContainer {
  protected readonly notifications = inject(NotificationService);
}
