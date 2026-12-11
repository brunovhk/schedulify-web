import { TestBed } from '@angular/core/testing';
import { NotificationService } from './notification.service';

describe('NotificationService', () => {
  let notifications: NotificationService;

  beforeEach(() => {
    vi.useFakeTimers();
    notifications = TestBed.inject(NotificationService);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stacks toasts with unique ids', () => {
    notifications.success('Saved.');
    notifications.error('Failed.');

    const toasts = notifications.toasts();
    expect(toasts.map((toast) => [toast.kind, toast.message])).toEqual([
      ['success', 'Saved.'],
      ['error', 'Failed.'],
    ]);
    expect(new Set(toasts.map((toast) => toast.id)).size).toBe(2);
  });

  it('dismisses one toast or all of them', () => {
    notifications.success('One');
    notifications.success('Two');
    const first = notifications.toasts()[0];

    notifications.dismiss(first?.id ?? 0);
    expect(notifications.toasts().map((toast) => toast.message)).toEqual(['Two']);

    notifications.clear();
    expect(notifications.toasts()).toEqual([]);
  });

  it('removes toasts on their own, keeping errors longer', () => {
    notifications.success('Saved.');
    notifications.error('Failed.');

    vi.advanceTimersByTime(4000);
    expect(notifications.toasts().map((toast) => toast.kind)).toEqual(['error']);

    vi.advanceTimersByTime(4000);
    expect(notifications.toasts()).toEqual([]);
  });
});
