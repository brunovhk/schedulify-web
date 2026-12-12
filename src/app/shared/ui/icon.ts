import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import {
  lucideArrowLeft,
  lucideCalendarCheck,
  lucideCalendarDays,
  lucideCheck,
  lucideChevronDown,
  lucideChevronLeft,
  lucideChevronRight,
  lucideCircleAlert,
  lucideCircleCheck,
  lucideClipboardList,
  lucideClock,
  lucideContactRound,
  lucideEllipsis,
  lucideInbox,
  lucideInfo,
  lucideLayoutDashboard,
  lucideLogOut,
  lucideMenu,
  lucidePlus,
  lucideRefreshCw,
  lucideSearch,
  lucideTriangleAlert,
  lucideUserPlus,
  lucideUsers,
  lucideX,
} from '@ng-icons/lucide';

/**
 * Every icon the application uses. Listing them here (instead of registering a whole set) keeps
 * the rest of the icon library out of the bundle.
 */
const ICONS = {
  arrowLeft: lucideArrowLeft,
  calendarCheck: lucideCalendarCheck,
  calendarDays: lucideCalendarDays,
  check: lucideCheck,
  chevronDown: lucideChevronDown,
  chevronLeft: lucideChevronLeft,
  chevronRight: lucideChevronRight,
  circleAlert: lucideCircleAlert,
  circleCheck: lucideCircleCheck,
  clipboardList: lucideClipboardList,
  clock: lucideClock,
  contactRound: lucideContactRound,
  ellipsis: lucideEllipsis,
  inbox: lucideInbox,
  info: lucideInfo,
  layoutDashboard: lucideLayoutDashboard,
  logOut: lucideLogOut,
  menu: lucideMenu,
  plus: lucidePlus,
  refreshCw: lucideRefreshCw,
  search: lucideSearch,
  triangleAlert: lucideTriangleAlert,
  userPlus: lucideUserPlus,
  users: lucideUsers,
  x: lucideX,
} as const;

export type IconName = keyof typeof ICONS;

/** A decorative icon: it is hidden from assistive technology, so give its button a text label. */
@Component({
  selector: 'app-icon',
  imports: [NgIcon],
  template: '<ng-icon [svg]="svg()" [size]="size()" aria-hidden="true" />',
  host: { class: 'inline-flex shrink-0' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppIcon {
  readonly name = input.required<IconName>();
  readonly size = input('1.25rem');

  protected readonly svg = computed(() => ICONS[this.name()]);
}
