import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';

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
})
export class FriendsDrawerComponent {
  private readonly friendService = inject(FriendService);

  readonly friends = computed(() => this.friendService.friends());

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly showOnline = signal(false);
  readonly showInGame = signal(false);
  readonly showAway = signal(false);
  readonly showOffline = signal(false);

  readonly statusLabel = STATUS_LABEL;
}
