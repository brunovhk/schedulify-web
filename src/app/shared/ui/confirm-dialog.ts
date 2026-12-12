import {
  afterRenderEffect,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
import { AppButton } from './button';
import { AppIcon } from './icon';

/**
 * A modal confirmation. Focus starts on the safe choice, stays inside the dialog and returns
 * to the element that opened it; Escape and a click outside cancel. Keys are handled on the
 * overlay, which receives them because focus never leaves the dialog.
 */
@Component({
  selector: 'app-confirm-dialog',
  imports: [AppButton, AppIcon],
  templateUrl: './confirm-dialog.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  readonly open = input(false);
  readonly heading = input.required<string>();
  readonly message = input.required<string>();
  readonly confirmLabel = input('Confirm');
  readonly cancelLabel = input('Cancel');
  readonly busy = input(false);

  readonly confirmed = output();
  readonly cancelled = output();

  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');
  private readonly confirmButton = viewChild<ElementRef<HTMLButtonElement>>('confirmButton');
  private opener: HTMLElement | null = null;

  constructor() {
    afterRenderEffect(() => {
      const cancel = this.cancelButton();

      if (cancel === undefined) {
        this.opener?.focus();
        this.opener = null;
      } else if (this.opener === null) {
        this.opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        cancel.nativeElement.focus();
      }
    });
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.open()) {
      return;
    }

    if (event.key === 'Escape') {
      this.cancelled.emit();
    } else if (event.key === 'Tab') {
      this.keepFocusInside(event);
    }
  }

  private keepFocusInside(event: KeyboardEvent): void {
    const first = this.cancelButton()?.nativeElement;
    const last = this.confirmButton()?.nativeElement;
    const target = event.shiftKey ? first : last;

    if (document.activeElement === target) {
      event.preventDefault();
      (event.shiftKey ? last : first)?.focus();
    }
  }
}
