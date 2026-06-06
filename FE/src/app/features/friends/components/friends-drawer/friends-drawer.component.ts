import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

import { FriendService } from '../../../../shared/services/friend.service';

const STATUS_LABEL: Record<string, string> = {
  online: 'Online',
  'in-game': 'In Game',
  away: 'Away',
  offline: 'Offline',
};

@Component({
  selector: 'app-friends-drawer',
  templateUrl: './friends-drawer.component.html',
  styleUrl: './friends-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, UpperCasePipe],
})
export class FriendsDrawerComponent {
  private readonly friendService = inject(FriendService);
  private readonly translate = inject(TranslateService);

  readonly pendingRequests = computed(() => this.friendService.requests());

  readonly friends = computed(() => this.friendService.friends());

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly showOnline = signal(true);
  readonly showInGame = signal(true);
  readonly showAway = signal(true);
  readonly showOffline = signal(true);

  readonly showRequestsModal = signal(false);
  readonly isClosingModal = signal(false);

  closeRequestsModal(): void {
    this.isClosingModal.set(true);
    setTimeout(() => {
      this.showRequestsModal.set(false);
      this.isClosingModal.set(false);
    }, 180);
  }

  acceptRequest(id: number): void {
    this.friendService.acceptRequest(id);
    if (this.pendingRequests().length === 0) this.closeRequestsModal();
  }

  declineRequest(id: number): void {
    this.friendService.declineRequest(id);
    if (this.pendingRequests().length === 0) this.closeRequestsModal();
  }

  get statusLabel(): Record<string, string> {
    return {
      online: this.translate.instant('FRIENDS.STATUS.ONLINE'),
      'in-game': this.translate.instant('FRIENDS.STATUS.IN_GAME'),
      away: this.translate.instant('FRIENDS.STATUS.AWAY'),
      offline: this.translate.instant('FRIENDS.STATUS.OFFLINE'),
    };
  }
}
