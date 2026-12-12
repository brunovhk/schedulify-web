import { CdkTrapFocus } from '@angular/cdk/a11y';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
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
  protected readonly auth = inject(AuthService);

  protected readonly navigationItems: readonly NavigationItem[] = [
    { label: 'Dashboard', path: '/dashboard', icon: 'layoutDashboard' },
    { label: 'Providers', path: '/providers', icon: 'users' },
    { label: 'Services', path: '/services', icon: 'clipboardList' },
    { label: 'Clients', path: '/clients', icon: 'contactRound' },
    { label: 'Appointments', path: '/appointments', icon: 'calendarDays' },
  ];
  protected readonly isMenuOpen = signal(false);
  protected readonly roleLabel = computed(() =>
    this.auth.user()?.role === 'admin' ? 'Administrator' : 'Staff',
  );

  private readonly menuButton = viewChild.required<ElementRef<HTMLButtonElement>>('menuButton');

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.closeMenu();
      });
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
}
