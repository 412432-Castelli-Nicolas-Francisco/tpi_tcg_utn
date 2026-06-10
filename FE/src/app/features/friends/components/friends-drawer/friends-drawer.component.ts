import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

import { FriendService } from '../../../../shared/services/friend.service';

@Component({
  selector: 'app-friends-drawer',
  imports: [NgIconComponent, TranslatePipe, UpperCasePipe],
  templateUrl: './friends-drawer.component.html',
  styleUrl: './friends-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsDrawerComponent {
  private readonly friendService = inject(FriendService);
  private readonly translate = inject(TranslateService);

  readonly friends = computed(() => this.friendService.friends());
  readonly pendingRequestsCount = computed(() => this.friendService.pendingRequestsCount());
  readonly visibleInvitations = computed(() => this.friendService.invitations().slice(0, 3));

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly hasAnyFriends = computed(() => this.friends().length > 0);

  readonly dismissingIds = signal<Set<number>>(new Set());

  close(): void {
    this.friendService.closeDrawer();
  }

  openModal(): void {
    this.friendService.toggleFriendsModal();
  }

  acceptInvitation(id: number): void {
    this.animateDismiss(id, () => this.friendService.acceptInvitation(id));
  }

  declineInvitation(id: number): void {
    this.animateDismiss(id, () => this.friendService.declineInvitation(id));
  }

  isDismissing(id: number): boolean {
    return this.dismissingIds().has(id);
  }

  private animateDismiss(id: number, action: () => void): void {
    this.dismissingIds.update(s => new Set([...s, id]));
    setTimeout(() => {
      action();
      this.dismissingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
    }, 280);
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
