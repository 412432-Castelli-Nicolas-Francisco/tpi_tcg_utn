import { ChangeDetectionStrategy, Component, computed, inject, signal, OnInit } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { AuthService } from '../../../features/auth/services/auth.service';
import { ShopService } from '../../../shared/services/shop.service';
import { SidebarService } from '../../services/sidebar.service';
import { LogoutModalService } from '../../services/logout-modal.service';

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
  styleUrl: './topbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick()',
  },
})
export class TopbarComponent implements OnInit {
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
  private readonly shopService = inject(ShopService);
  private readonly sidebarService = inject(SidebarService);
  private readonly logoutModalService = inject(LogoutModalService);

  readonly showUserMenu = signal(false);
  readonly showCoinsModal = signal(false);
  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly coins = computed(() => this.shopService.balance());
  readonly coinDelta = computed(() => this.shopService.coinDelta());
  readonly addingCoins = signal(false);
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

  ngOnInit(): void {
    this.shopService.getBalance().subscribe({ error: () => {} });
  }

  openSidebar(): void {
    this.sidebarService.open();
  }

  toggleUserMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.showUserMenu.update((value) => !value);
  }

  keepUserMenuOpen(event: MouseEvent): void {
    event.stopPropagation();
  }

  toggleCoinsModal(event: MouseEvent): void {
    event.stopPropagation();
    this.showCoinsModal.update(v => !v);
  }

  addCoins(amount: number): void {
    if (this.addingCoins()) return;
    this.addingCoins.set(true);
    this.shopService.addFreeCoins(amount).subscribe({
      next: () => { this.addingCoins.set(false); this.showCoinsModal.set(false); },
      error: () => this.addingCoins.set(false),
    });
  }

  onDocumentClick(): void {
    this.showUserMenu.set(false);
    this.showCoinsModal.set(false);
  }

  logout(): void {
    this.showUserMenu.set(false);
    this.logoutModalService.show();
  }

  private sectionFromUrl(url: string): string {
    const section = url.split('?')[0].split('/')[2] ?? 'play';
    return SECTION_TITLES[section] ?? 'Launcher';
  }
}
