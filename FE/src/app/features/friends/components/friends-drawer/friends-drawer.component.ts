import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

import { AddFriendModalComponent } from '../add-friend-modal/add-friend-modal.component';
import { FriendService } from '../../../../shared/services/friend.service';

@Component({
  selector: 'app-friends-drawer',
  imports: [AddFriendModalComponent, NgIconComponent, TranslatePipe, UpperCasePipe],
  templateUrl: './friends-drawer.component.html',
  styleUrl: './friends-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsDrawerComponent implements OnInit {
  private readonly friendService = inject(FriendService);
  private readonly translate = inject(TranslateService);

  readonly pendingRequests = computed(() => this.friendService.requests());
  readonly friends = computed(() => this.friendService.friends());
  readonly requests = computed(() => this.friendService.requests());

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly showOnline = signal(true);
  readonly showInGame = signal(true);
  readonly showAway = signal(true);
  readonly showOffline = signal(true);
  readonly showAddFriendModal = signal(false);

  readonly showRequestsModal = signal(false);
  readonly isClosingModal = signal(false);

  ngOnInit(): void {
    this.friendService.loadFriends();
    this.friendService.loadPendingRequests();
  }

  closeRequestsModal(): void {
    this.isClosingModal.set(true);
    setTimeout(() => {
      this.showRequestsModal.set(false);
      this.isClosingModal.set(false);
    }, 180);
  }

  acceptRequest(friendshipId: number): void {
    this.friendService.acceptRequest(friendshipId);
    if (this.pendingRequests().length === 0) this.closeRequestsModal();
  }

  declineRequest(friendshipId: number): void {
    this.friendService.declineRequest(friendshipId);
    if (this.pendingRequests().length === 0) this.closeRequestsModal();
  }

  openAddFriendModal(): void {
    this.showAddFriendModal.set(true);
  }

  closeAddFriendModal(): void {
    this.showAddFriendModal.set(false);
    this.friendService.loadPendingRequests();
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
