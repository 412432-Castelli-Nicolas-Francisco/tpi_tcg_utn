import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { AuthService } from '../../../features/auth/services/auth.service';

const SECTION_TITLES: Record<string, string> = {
  play: 'Play',
  cards: 'Cards',
  decks: 'Decks',
  collection: 'Collection',
  shop: 'Shop',
  leaderboard: 'Leaderboard',
  settings: 'Settings',
  profile: 'Profile',
};

@Component({
  selector: 'app-topbar',
  imports: [RouterLink],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick()',
  },
})
export class TopbarComponent {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);

  readonly showUserMenu = signal(false);
  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly coins = 1250;
  readonly currentSection = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      startWith(null),
      map(() => this.sectionFromUrl(this.router.url))
    ),
    { initialValue: this.sectionFromUrl(this.router.url) }
  );

  readonly displayName = computed(() => this.currentUser()?.username ?? 'Trainer');
  readonly userInitials = computed(() =>
    this.displayName()
      .split(/\s|_/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'T'
  );

  toggleUserMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.showUserMenu.update((value) => !value);
  }

  keepUserMenuOpen(event: MouseEvent): void {
    event.stopPropagation();
  }

  onDocumentClick(): void {
    this.showUserMenu.set(false);
  }

  logout(): void {
    this.showUserMenu.set(false);
    this.authService.logout();
  }

  private sectionFromUrl(url: string): string {
    const section = url.split('?')[0].split('/')[2] ?? 'play';
    return SECTION_TITLES[section] ?? 'Launcher';
  }
}
