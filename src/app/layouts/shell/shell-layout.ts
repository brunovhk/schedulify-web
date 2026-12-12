import { CdkTrapFocus } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  Injector,
  afterNextRender,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { Avatar } from '../../shared/ui/avatar';
import { Brand } from '../../shared/ui/brand';
import { AppIconButton } from '../../shared/ui/button';
import { AppIcon, IconName } from '../../shared/ui/icon';
import { Menu, MenuItem } from '../../shared/ui/menu';

interface NavigationItem {
  readonly label: string;
  readonly path: string;
  readonly icon: IconName;
}

@Component({
  selector: 'app-shell-layout',
  imports: [
    CdkTrapFocus,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    Avatar,
    Brand,
    AppIcon,
    AppIconButton,
    Menu,
    MenuItem,
  ],
  templateUrl: './shell-layout.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape()' },
})
export class ShellLayout {
  private readonly router = inject(Router);
  private readonly title = inject(Title);
  private readonly injector = inject(Injector);
  /** The path (no query or fragment) of the page on screen, to tell a new page from a new filter. */
  private currentPath: string | null = null;
  protected readonly auth = inject(AuthService);

  protected readonly navigationItems: readonly NavigationItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: 'layoutDashboard' },
    { label: 'Providers', path: '/providers', icon: 'users' },
    { label: 'Services', path: '/services', icon: 'clipboardList' },
    { label: 'Clients', path: '/clients', icon: 'contactRound' },
    { label: 'Appointments', path: '/appointments', icon: 'calendarDays' },
  ];
  protected readonly isMenuOpen = signal(false);
  /** Read out by screen readers after each page change, as the browser does not announce it. */
  protected readonly announcement = signal('');
  protected readonly roleLabel = computed(() =>
    this.auth.user()?.role === 'admin' ? 'Administrator' : 'Staff',
  );

  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');
  private readonly main = viewChild.required<ElementRef<HTMLElement>>('main');

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        this.closeMenu();
        this.moveFocusToPage(event.urlAfterRedirects);
      });
  }

  protected skipToContent(event: Event): void {
    event.preventDefault();
    this.main().nativeElement.focus();
  }

  protected signOut(): void {
    this.auth.logout().subscribe(() => {
      void this.router.navigate(['/login']);
    });
  }

  protected toggleMenu(): void {
    this.isMenuOpen.update((isOpen) => !isOpen);
  }

  protected closeMenu(restoreFocus = false): void {
    this.isMenuOpen.set(false);
    if (restoreFocus) {
      this.menuButton().nativeElement.focus();
    }
  }

  protected onEscape(): void {
    if (this.isMenuOpen()) {
      this.closeMenu(true);
    }
  }

  /**
   * After a navigation to another page the focus would stay on the link that was used, or be lost
   * with the page that went away. It moves to the new page's heading and the title is announced.
   * A change of filter or page number only changes the query string and leaves the focus alone,
   * and so does the first page, where the browser already starts at the top.
   */
  private moveFocusToPage(url: string): void {
    const path = url.split(/[?#]/)[0] ?? url;
    const isNewPage = this.currentPath !== null && path !== this.currentPath;

    this.currentPath = path;
    if (!isNewPage) {
      return;
    }

    afterNextRender(
      () => {
        const main = this.main().nativeElement;
        const heading = main.querySelector<HTMLElement>('h1');
        const target = heading ?? main;

        target.setAttribute('tabindex', '-1');
        // Focusing the heading also scrolls it into view, which brings the new page to the top.
        target.focus();
        this.announcement.set(this.title.getTitle());
      },
      { injector: this.injector },
    );
  }
}
