import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

import { CoinIconComponent } from '../../../features/shop/components/coin-icon/coin-icon.component';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { FriendService } from '../../../shared/services/friend.service';
import { ShopService } from '../../../shared/services/shop.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { GameService } from '../../../features/game/game-board/game.service';
import { ActionType } from '../../../features/game/game-board/game.models';
import { AudioService } from '../../../shared/services/audio.service';

interface NavItem {
  id: string;
  label: string;
  route: string;
  icon?: string;
  prominent?: boolean;
}

@Component({
  selector: 'app-topbar',
  imports: [RouterLink, RouterLinkActive, TranslatePipe, NgIconComponent, CoinIconComponent],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick()',
  },
})
export class TopbarComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly friendService = inject(FriendService);
  private readonly shopService = inject(ShopService);
  private readonly collectionService = inject(CollectionService);
  private readonly logoutModalService = inject(LogoutModalService);
  private readonly settingsModalService = inject(SettingsModalService);
  private readonly gameService = inject(GameService);
  private readonly audioService = inject(AudioService);

  readonly showUserMenu = signal(false);
  readonly showNotificationsDropdown = signal(false);
  readonly showActiveGameMenu = signal(false);
  readonly showFinalizeConfirm = signal(false);
  readonly isFinalizing = signal(false);
  readonly finalizeError = signal<string | null>(null);
  readonly showMobileMenu = signal(false);

  readonly activeGame = computed(() => this.gameService.activeGame());

  readonly isFriendsDrawerOpen = computed(() => this.friendService.isDrawerOpen());

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly coins = computed(() => this.shopService.balance());
  readonly coinDelta = computed(() => this.shopService.coinDelta());
  // readonly addingCoins = signal(false);

  readonly displayName = computed(() => this.currentUser()?.username ?? 'Trainer');
  readonly avatarUrl = computed(() => this.currentUser()?.avatarUrl ?? null);
  readonly userInitials = computed(() =>
    this.displayName()
      .split(/\s|_/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'T'
  );

  readonly navItems: NavItem[] = [
    { id: 'home',       label: 'TOPBAR.HOME',       route: '/launcher/home',       icon: 'heroHome' },
    { id: 'collection', label: 'TOPBAR.COLLECTION',  route: '/launcher/collection', icon: 'heroSquare3Stack3d' },
    { id: 'play',       label: 'TOPBAR.PLAY',        route: '/launcher/play',       icon: 'heroPlay', prominent: true },
    { id: 'decks',      label: 'TOPBAR.DECKS',       route: '/launcher/decks',      icon: 'heroArchiveBox' },
    { id: 'shop',       label: 'TOPBAR.SHOP',        route: '/launcher/shop',       icon: 'heroShoppingBag' },
  ];

  ngOnInit(): void {
    this.gameService.loadActiveGame();
  }

  readonly friendsIcon = 'heroUsers';
  readonly activeGameIcon = 'heroBolt';
  readonly profileIcon = 'heroUser';
  readonly settingsIcon = 'heroCog6Tooth';
  readonly signOutIcon = 'heroArrowRightStartOnRectangle';

  readonly pendingRequests = computed(() => this.friendService.requests());
  readonly pendingInvitations = computed(() => this.friendService.invitations());
  readonly requestsBadgeCount = computed(() => this.friendService.unseenRequestsCount());
  readonly invitationsBadgeCount = computed(() => this.friendService.pendingInvitationsCount());
  readonly totalBadgeCount = computed(() => this.friendService.totalBadgeCount());

  playClick(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
  }

  playPlayBtn(): void {
    this.audioService.playSfx('/audio/play_button_sfx.mp3');
  }

  prefetchRoute(itemId: string): void {
    if (itemId === 'collection') {
      this.collectionService.getCollectionView().subscribe({ error: () => {} });
    } else if (itemId === 'decks') {
      this.collectionService.getMyCollection().subscribe({ error: () => {} });
    }
  }

  toggleUserMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.playClick();
    this.showUserMenu.update((value) => !value);
  }

  goToShopCoins(): void {
    this.router.navigate(['/launcher/shop'], { queryParams: { tab: 'coins' } });
  }

  // toggleCoinsModal(event: MouseEvent): void {
  //   event.stopPropagation();
  //   this.showCoinsModal.update((v) => !v);
  // }

  toggleFriendsDrawer(event: MouseEvent): void {
    event.stopPropagation();
    this.playClick();
    this.friendService.toggleDrawer();
    this.showNotificationsDropdown.set(false);
    this.showUserMenu.set(false);
  }

  toggleNotificationsDropdown(event: MouseEvent): void {
    event.stopPropagation();
    const opening = !this.showNotificationsDropdown();
    this.showNotificationsDropdown.set(opening);
    if (opening) {
      this.showUserMenu.set(false);
    }
  }

  // addCoins(amount: number): void {
  //   if (this.addingCoins()) return;
  //   this.addingCoins.set(true);
  //   this.shopService.addFreeCoins(amount).subscribe({
  //     next: () => { this.addingCoins.set(false); this.showCoinsModal.set(false); },
  //     error: () => this.addingCoins.set(false),
  //   });
  // }

  toggleActiveGameMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.playClick();
    const opening = !this.showActiveGameMenu();
    this.showActiveGameMenu.set(opening);
    if (opening) {
      this.showUserMenu.set(false);
      this.showNotificationsDropdown.set(false);
    }
    this.showFinalizeConfirm.set(false);
  }

  resumeActiveGame(): void {
    const game = this.gameService.activeGame();
    if (!game) return;
    this.playClick();
    this.showActiveGameMenu.set(false);
    this.router.navigate(['/game', game.gameId]);
  }

  dismissActiveGame(): void {
    this.playClick();
    this.gameService.clearActiveGame();
    this.showActiveGameMenu.set(false);
    this.showFinalizeConfirm.set(false);
  }

  openFinalizeConfirm(): void {
    this.playClick();
    this.finalizeError.set(null);
    this.showFinalizeConfirm.set(true);
  }

  cancelFinalize(): void {
    if (this.isFinalizing()) return;
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.showFinalizeConfirm.set(false);
  }

  confirmFinalize(): void {
    const game = this.gameService.activeGame();
    if (!game || this.isFinalizing()) return;
    this.playClick();
    this.isFinalizing.set(true);
    this.finalizeError.set(null);
    this.gameService
      .processAction(game.gameId, { type: ActionType.CONCEDE })
      .subscribe({
        next: () => {
          this.isFinalizing.set(false);
          this.showFinalizeConfirm.set(false);
          this.showActiveGameMenu.set(false);
          this.gameService.clearActiveGame();
        },
        error: (err) => {
          this.isFinalizing.set(false);
          this.finalizeError.set(err?.error?.message ?? 'Could not finalize the match.');
        },
      });
  }

  toggleMobileMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.playClick();
    this.showMobileMenu.update((v) => !v);
    this.showUserMenu.set(false);
    this.showNotificationsDropdown.set(false);
    this.showActiveGameMenu.set(false);
  }

  onDocumentClick(): void {
    this.showUserMenu.set(false);
    this.showNotificationsDropdown.set(false);
    this.showActiveGameMenu.set(false);
    this.showMobileMenu.set(false);
  }

  openSettings(): void {
    this.playClick();
    this.showUserMenu.set(false);
    this.settingsModalService.show();
  }

  logout(): void {
    this.playClick();
    this.showUserMenu.set(false);
    this.logoutModalService.show();
  }
}
