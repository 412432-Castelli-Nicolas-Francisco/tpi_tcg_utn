import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

import { FriendService } from '../../../../shared/services/friend.service';
import { FriendsDrawerService } from '../../shared/friends-drawer.service';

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
  host: {
    '(document:click)': 'onDocumentClick($event)',
  },
})
export class FriendsDrawerComponent {
  private readonly friendService = inject(FriendService);
  private readonly drawerService = inject(FriendsDrawerService);

  readonly friends = computed(() => this.friendService.friends());
  readonly pendingRequests = computed(() => this.friendService.requests());

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly showOnline = signal(true);
  readonly showInGame = signal(true);
  readonly showAway = signal(true);
  readonly showOffline = signal(true);

  readonly statusLabel = STATUS_LABEL;

  acceptRequest(id: number): void { this.friendService.acceptRequest(id); }
  declineRequest(id: number): void { this.friendService.declineRequest(id); }

  close(): void {
    this.drawerService.close();
  }

  onDocumentClick(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    if (!target.closest('app-friends-drawer') && !target.closest('.friends-btn')) {
      this.drawerService.close();
    }
  }
}
