import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  ElementRef,
  computed,
  contentChildren,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FOCUS_RING } from './classes';
import { AppIcon } from './icon';

/** An entry of a {@link Menu}: a link or a button. */
@Directive({
  selector: 'a[appMenuItem], button[appMenuItem]',
  host: {
    role: 'menuitem',
    tabindex: '-1',
    '[class]': 'classes()',
  },
})
export class MenuItem {
  readonly tone = input<'default' | 'danger'>('default');

  readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly classes = computed(
    () =>
      `flex h-10 w-full cursor-pointer items-center gap-2 rounded-lg px-3 text-left text-sm font-medium focus:outline-none focus-visible:bg-slate-100 ${
        this.tone() === 'danger'
          ? 'text-red-700 hover:bg-red-50 focus-visible:bg-red-50'
          : 'text-slate-800 hover:bg-slate-100'
      }`,
  );

  focus(): void {
    this.element.focus();
  }
}

const DEFAULT_TRIGGER = `inline-flex size-9 items-center justify-center rounded-control text-slate-600 hover:bg-slate-100 hover:text-slate-900 ${FOCUS_RING}`;

const POSITIONS: ConnectedPosition[] = [
  { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top', offsetY: 4 },
  { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom', offsetY: -4 },
];

/**
 * A button that opens a menu of {@link MenuItem}s. By default it is a "more actions" icon button for table rows; put an element with `menuTrigger` inside to use your own content (and `triggerClass` for its styling). It follows the menu button
 * pattern: Enter, Space or the arrow keys open it, the arrows, Home and End move between items,
 * Escape closes it and gives the focus back to the button.
 */
@Component({
  selector: 'app-menu',
  imports: [CdkConnectedOverlay, CdkOverlayOrigin, AppIcon],
  template: `
    <button
      #trigger
      type="button"
      cdkOverlayOrigin
      #origin="cdkOverlayOrigin"
      [class]="triggerClass()"
      aria-haspopup="menu"
      [attr.aria-expanded]="isOpen()"
      [attr.aria-label]="label()"
      (click)="toggle()"
      (keydown)="onTriggerKeydown($event)"
    >
      <ng-content select="[menuTrigger]">
        <app-icon name="ellipsis" />
      </ng-content>
    </button>
    <ng-template
      cdkConnectedOverlay
      [cdkConnectedOverlayOrigin]="origin"
      [cdkConnectedOverlayOpen]="isOpen()"
      [cdkConnectedOverlayPositions]="positions"
      (attach)="focusItem(0)"
      (detach)="isOpen.set(false)"
      (overlayOutsideClick)="onOutsideClick($event)"
    >
      <div
        role="menu"
        tabindex="-1"
        class="min-w-44 rounded-card border border-slate-200 bg-white p-1 shadow-lg"
        [attr.aria-label]="label()"
        (keydown)="onMenuKeydown($event)"
        (click)="close(false)"
      >
        <ng-content />
      </div>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Menu {
  /** Accessible name of the button, for example "Actions for Jane Doe". */
  readonly label = input.required<string>();
  readonly triggerClass = input(DEFAULT_TRIGGER);

  protected readonly isOpen = signal(false);
  protected readonly positions = POSITIONS;

  private readonly items = contentChildren(MenuItem);
  private readonly trigger = viewChild.required<ElementRef<HTMLButtonElement>>('trigger');

  protected toggle(): void {
    this.isOpen.update((open) => !open);
  }

  protected close(restoreFocus = true): void {
    this.isOpen.set(false);
    if (restoreFocus) {
      this.trigger().nativeElement.focus();
    }
  }

  protected focusItem(index: number): void {
    const items = this.items();
    const count = items.length;

    if (count === 0) {
      return;
    }

    items[(index + count) % count]?.focus();
  }

  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      this.isOpen.set(true);
    }
  }

  protected onOutsideClick(event: MouseEvent): void {
    // A click on the button itself is a toggle, handled by the button.
    if (!(event.target instanceof Node) || !this.trigger().nativeElement.contains(event.target)) {
      this.isOpen.set(false);
    }
  }

  protected onMenuKeydown(event: KeyboardEvent): void {
    const items = this.items();
    const current = items.findIndex((item) => item.element === document.activeElement);

    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.focusItem(current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.focusItem(current - 1);
        break;
      case 'Home':
        event.preventDefault();
        this.focusItem(0);
        break;
      case 'End':
        event.preventDefault();
        this.focusItem(items.length - 1);
        break;
      case 'Escape':
        event.preventDefault();
        this.close();
        break;
      case 'Tab':
        this.close(false);
        break;
    }
  }
}
