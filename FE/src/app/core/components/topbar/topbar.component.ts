import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthService } from '../../../features/auth/shared/auth.service';
import { FriendService } from '../../../shared/services/friend.service';
import { ShopService } from '../../../shared/services/shop.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';

interface NavItem {
  id: string;
  label: string;
  route: string;
  prominent?: boolean;
}

@Component({
  selector: 'app-topbar',
  imports: [RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick()',
  },
})
export class TopbarComponent {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly friendService = inject(FriendService);
  private readonly shopService = inject(ShopService);
  private readonly logoutModalService = inject(LogoutModalService);
  private readonly settingsModalService = inject(SettingsModalService);

  readonly showUserMenu = signal(false);
  // readonly showCoinsModal = signal(false);
  readonly showFriendsDropdown = signal(false);
  readonly showNotificationsDropdown = signal(false);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly coins = computed(() => this.shopService.balance());
  readonly coinDelta = computed(() => this.shopService.coinDelta());
  // readonly addingCoins = signal(false);

  readonly displayName = computed(() => this.currentUser()?.username ?? 'Trainer');
  readonly userInitials = computed(() =>
    this.displayName()
      .split(/\s|_/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'T'
  );

  readonly navItems: NavItem[] = [
    { id: 'home', label: 'TOPBAR.HOME', route: '/launcher/home' },
    { id: 'decks', label: 'TOPBAR.DECKS', route: '/launcher/decks' },
    { id: 'play', label: 'TOPBAR.PLAY', route: '/launcher/play', prominent: true },
    { id: 'collection', label: 'TOPBAR.COLLECTION', route: '/launcher/collection' },
    { id: 'shop', label: 'TOPBAR.SHOP', route: '/launcher/shop' },
  ];

  readonly pendingRequests = computed(() => this.friendService.requests());
  readonly pendingInvitations = computed(() => this.friendService.invitations());
  readonly requestsBadgeCount = computed(() => this.friendService.unseenRequestsCount());
  readonly invitationsBadgeCount = computed(() => this.friendService.unseenInvitationsCount());

  toggleUserMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.showUserMenu.update((value) => !value);
  }

  goToShopCoins(): void {
    this.router.navigate(['/launcher/shop'], { queryParams: { tab: 'coins' } });
  }

  // toggleCoinsModal(event: MouseEvent): void {
  //   event.stopPropagation();
  //   this.showCoinsModal.update((v) => !v);
  // }

  toggleFriendsDropdown(event: MouseEvent): void {
    event.stopPropagation();
    const opening = !this.showFriendsDropdown();
    this.showFriendsDropdown.set(opening);
    if (opening) {
      this.showNotificationsDropdown.set(false);
      this.showUserMenu.set(false);
      // this.showCoinsModal.set(false);
      this.friendService.markRequestsAsSeen();
    }
  }

  toggleNotificationsDropdown(event: MouseEvent): void {
    event.stopPropagation();
    const opening = !this.showNotificationsDropdown();
    this.showNotificationsDropdown.set(opening);
    if (opening) {
      this.showFriendsDropdown.set(false);
      this.showUserMenu.set(false);
      // this.showCoinsModal.set(false);
      this.friendService.markInvitationsAsSeen();
    }
  }

  acceptRequest(id: number): void {
    this.friendService.acceptRequest(id);
  }

  declineRequest(id: number): void {
    this.friendService.declineRequest(id);
  }

  acceptInvitation(id: number): void {
    this.friendService.acceptInvitation(id);
  }

  declineInvitation(id: number): void {
    this.friendService.declineInvitation(id);
  }

  // addCoins(amount: number): void {
  //   if (this.addingCoins()) return;
  //   this.addingCoins.set(true);
  //   this.shopService.addFreeCoins(amount).subscribe({
  //     next: () => { this.addingCoins.set(false); this.showCoinsModal.set(false); },
  //     error: () => this.addingCoins.set(false),
  //   });
  // }

  onDocumentClick(): void {
    this.showUserMenu.set(false);
    // this.showCoinsModal.set(false);
    this.showFriendsDropdown.set(false);
    this.showNotificationsDropdown.set(false);
  }

  openSettings(): void {
    this.showUserMenu.set(false);
    this.settingsModalService.show();
  }

  logout(): void {
    this.showUserMenu.set(false);
    this.logoutModalService.show();
  }
}
