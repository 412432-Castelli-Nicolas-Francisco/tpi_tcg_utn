<<<<<<< HEAD
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
=======
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
>>>>>>> f637fa1 (feat(friends): connect friends drawer to API with add-friend modal (HU-09-03))

import { AddFriendModalComponent } from '../add-friend-modal/add-friend-modal.component';
import { FriendService } from '../../../../shared/services/friend.service';

const STATUS_LABEL: Record<string, string> = {
  online: 'Online',
  'in-game': 'In Game',
  away: 'Away',
  offline: 'Offline',
};

@Component({
  selector: 'app-friends-drawer',
  imports: [AddFriendModalComponent],
  templateUrl: './friends-drawer.component.html',
  styleUrl: './friends-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, UpperCasePipe],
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
  readonly showRequests = signal(true);
  readonly showAddFriendModal = signal(false);

<<<<<<< HEAD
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
=======
  readonly statusLabel = STATUS_LABEL;

  ngOnInit(): void {
    this.friendService.loadFriends();
    this.friendService.loadPendingRequests();
  }

  openAddFriendModal(): void {
    this.showAddFriendModal.set(true);
  }

  closeAddFriendModal(): void {
    this.showAddFriendModal.set(false);
    this.friendService.loadPendingRequests();
  }

  onAccept(friendshipId: number): void {
    this.friendService.acceptRequest(friendshipId);
  }

  onDecline(friendshipId: number): void {
    this.friendService.declineRequest(friendshipId);
>>>>>>> f637fa1 (feat(friends): connect friends drawer to API with add-friend modal (HU-09-03))
  }
}
