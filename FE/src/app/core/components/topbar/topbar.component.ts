import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { filter, map } from 'rxjs';

import { AuthService } from '../../../features/auth/shared/auth.service';
import { FriendService } from '../../../shared/services/friend.service';
import { ShopService } from '../../../shared/services/shop.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { Tab, TabService } from '../../services/tab.service';

@Component({
  selector: 'app-topbar',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './topbar.component.html',
  styleUrl: './topbar.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:click)': 'onDocumentClick()',
  },
})
export class TopbarComponent {
  private readonly authService = inject(AuthService);
  private readonly friendService = inject(FriendService);
  private readonly shopService = inject(ShopService);
  private readonly logoutModalService = inject(LogoutModalService);
  private readonly tabService = inject(TabService);
  private readonly router = inject(Router);

  readonly showUserMenu = signal(false);
  readonly showCoinsModal = signal(false);
  readonly showNotificationsDropdown = signal(false);

  readonly tabs = this.tabService.tabs;

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  readonly coins = computed(() => this.shopService.balance());
  readonly coinDelta = computed(() => this.shopService.coinDelta());
  readonly addingCoins = signal(false);

  readonly displayName = computed(() => this.currentUser()?.username ?? 'Trainer');
  readonly userInitials = computed(() =>
    this.displayName()
      .split(/\s|_/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join('') || 'T'
  );

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  readonly breadcrumbs = computed(() => {
    const path = this.currentUrl().split('?')[0].split('#')[0];
    const segments = path.split('/').filter(Boolean);
    return ['codemon-tcg', ...segments];
  });

  readonly pendingInvitations = computed(() => this.friendService.invitations());
  readonly invitationsBadgeCount = computed(() => this.friendService.pendingInvitationsCount());

  toggleUserMenu(event: MouseEvent): void {
    event.stopPropagation();
    this.showUserMenu.update((value) => !value);
  }

  toggleCoinsModal(event: MouseEvent): void {
    event.stopPropagation();
    this.showCoinsModal.update((v) => !v);
  }

  toggleNotificationsDropdown(event: MouseEvent): void {
    event.stopPropagation();
    const opening = !this.showNotificationsDropdown();
    this.showNotificationsDropdown.set(opening);
    if (opening) {
      this.showUserMenu.set(false);
      this.showCoinsModal.set(false);
      this.friendService.markInvitationsAsSeen();
    }
  }

  closeTab(event: MouseEvent, tab: Tab): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.currentUrl().startsWith(tab.route)) {
      this.router.navigate(['/launcher/home']);
    }
    this.tabService.close(tab.id);
  }

  acceptInvitation(id: number): void {
    this.friendService.acceptInvitation(id);
  }

  declineInvitation(id: number): void {
    this.friendService.declineInvitation(id);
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
    this.showNotificationsDropdown.set(false);
  }

  logout(): void {
    this.showUserMenu.set(false);
    this.logoutModalService.show();
  }
}
