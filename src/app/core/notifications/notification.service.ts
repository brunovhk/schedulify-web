import { Injectable, signal } from '@angular/core';

export type ToastKind = 'success' | 'error';

export interface Toast {
  readonly id: number;
  readonly kind: ToastKind;
  readonly message: string;
}

const SUCCESS_MS = 4000;
const ERROR_MS = 8000;

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private nextId = 1;
  private readonly toastsState = signal<readonly Toast[]>([]);

  readonly toasts = this.toastsState.asReadonly();

  success(message: string): void {
    this.add('success', message, SUCCESS_MS);
  }

  error(message: string): void {
    this.add('error', message, ERROR_MS);
  }

  dismiss(id: number): void {
    this.toastsState.update((toasts) => toasts.filter((toast) => toast.id !== id));
  }

  clear(): void {
    this.toastsState.set([]);
  }

  private add(kind: ToastKind, message: string, durationMs: number): void {
    const id = this.nextId++;

    this.toastsState.update((toasts) => [...toasts, { id, kind, message }]);
    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }
}
