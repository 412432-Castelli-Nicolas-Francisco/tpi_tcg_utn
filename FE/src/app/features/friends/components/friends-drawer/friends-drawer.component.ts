import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { Router } from '@angular/router';

import { ChatService } from '../../../../shared/services/chat.service';
import { FriendService } from '../../../../shared/services/friend.service';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';
import { DirectMessage, Friend } from '../../models/friends.models';

@Component({
  selector: 'app-friends-drawer',
  imports: [NgIconComponent, TranslatePipe, UpperCasePipe, ConfirmModalComponent],
  templateUrl: './friends-drawer.component.html',
  styleUrl: './friends-drawer.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsDrawerComponent {
  private readonly friendService = inject(FriendService);
  private readonly chatService = inject(ChatService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  readonly friends = computed(() => this.friendService.friends());
  readonly pendingRequestsCount = computed(() => this.friendService.pendingRequestsCount());
  readonly visibleInvitations = computed(() => this.friendService.invitations().slice(0, 3));

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly hasAnyFriends = computed(() => this.friends().length > 0);

  readonly unreadConversations = computed(() => {
    const unread = this.chatService.unreadByFriendship();
    const conversations = this.chatService.conversations();
    const friends = this.friends();

    return Object.entries(unread)
      .filter(([, count]) => count > 0)
      .map(([friendshipIdStr, count]) => {
        const friendshipId = Number(friendshipIdStr);
        const friend = friends.find(f => f.id === friendshipId);
        if (!friend) return null;
        const messages = conversations[friendshipId] ?? [];
        return { friend, count, lastMessage: messages[messages.length - 1] };
      })
      .filter((entry): entry is { friend: Friend; count: number; lastMessage: DirectMessage } => entry !== null);
  });

  readonly dismissingIds = signal<Set<number>>(new Set());
  readonly expandedFriendId = signal<number | null>(null);
  readonly pendingRemoveFriend = signal<Friend | null>(null);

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

  toggleFriendActions(id: number): void {
    this.expandedFriendId.update(current => current === id ? null : id);
  }

  openChat(friendshipId: number): void {
    this.expandedFriendId.set(null);
    this.chatService.openChat(friendshipId);
  }

  viewProfile(username: string): void {
    this.expandedFriendId.set(null);
    this.router.navigate(['/launcher/profile/info'], { queryParams: { user: username } });
    this.friendService.closeDrawer();
  }

  removeFriend(friend: Friend): void {
    this.expandedFriendId.set(null);
    this.pendingRemoveFriend.set(friend);
  }

  onConfirmRemoveFriend(): void {
    const friend = this.pendingRemoveFriend();
    if (!friend) return;
    this.pendingRemoveFriend.set(null);
    this.animateDismiss(friend.id, () => this.friendService.removeFriend(friend.id));
  }

  onCancelRemoveFriend(): void {
    this.pendingRemoveFriend.set(null);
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
