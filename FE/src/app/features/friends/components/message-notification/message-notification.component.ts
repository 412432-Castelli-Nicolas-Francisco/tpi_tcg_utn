import { ChangeDetectionStrategy, Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';

import { ChatService } from '../../../../shared/services/chat.service';
import { FriendService } from '../../../../shared/services/friend.service';
import { DirectMessage, Friend } from '../../models/friends.models';

interface MessageNotification {
  friend: Friend;
  count: number;
  lastMessage: DirectMessage | undefined;
  friendshipId: number;
}

const AUTO_DISMISS_MS = 5000;
const FADE_OUT_MS = 350;

@Component({
  selector: 'app-message-notification',
  templateUrl: './message-notification.component.html',
  styleUrl: './message-notification.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MessageNotificationComponent implements OnDestroy {
  private readonly chatService = inject(ChatService);
  private readonly friendService = inject(FriendService);

  private readonly dismissedIds = signal<ReadonlySet<number>>(new Set());
  private readonly fadingIds = signal<ReadonlySet<number>>(new Set());
  private readonly timers = new Map<number, ReturnType<typeof setTimeout>>();
  private prevUnread: Record<number, number> = {};

  constructor() {
    effect(() => {
      const unread = this.chatService.unreadByFriendship();
      const activeId = this.chatService.activeFriendshipId();

      for (const [idStr, count] of Object.entries(unread)) {
        const id = Number(idStr);
        if (id === activeId || count <= 0) continue;
        if ((this.prevUnread[id] ?? 0) < count) {
          this.scheduleAutoDismiss(id);
        }
      }

      // Remove dismissed state for friendships that no longer have unread
      for (const id of this.timers.keys()) {
        if (!unread[id] || unread[id] <= 0) {
          clearTimeout(this.timers.get(id)!);
          this.timers.delete(id);
          this.fadingIds.update(s => { const n = new Set(s); n.delete(id); return n; });
          this.dismissedIds.update(s => { const n = new Set(s); n.delete(id); return n; });
        }
      }

      this.prevUnread = Object.fromEntries(
        Object.entries(unread).map(([k, v]) => [Number(k), v])
      );
    });
  }

  readonly notifications = computed((): MessageNotification[] => {
    if (this.friendService.isDrawerOpen()) return [];

    const unread = this.chatService.unreadByFriendship();
    const conversations = this.chatService.conversations();
    const friends = this.friendService.friends();
    const activeId = this.chatService.activeFriendshipId();
    const dismissed = this.dismissedIds();

    const result: MessageNotification[] = [];
    for (const [idStr, count] of Object.entries(unread)) {
      if (count <= 0) continue;
      const friendshipId = Number(idStr);
      if (friendshipId === activeId) continue;
      if (dismissed.has(friendshipId)) continue;
      const friend = friends.find(f => f.id === friendshipId);
      if (!friend) continue;
      const messages = conversations[friendshipId] ?? [];
      result.push({ friend, count, lastMessage: messages[messages.length - 1], friendshipId });
    }
    return result;
  });

  readonly isFading = (friendshipId: number): boolean => this.fadingIds().has(friendshipId);

  openChat(friendshipId: number): void {
    this.chatService.openChat(friendshipId);
  }

  ngOnDestroy(): void {
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }

  private scheduleAutoDismiss(friendshipId: number): void {
    const existing = this.timers.get(friendshipId);
    if (existing !== undefined) clearTimeout(existing);
    this.fadingIds.update(s => { const n = new Set(s); n.delete(friendshipId); return n; });
    this.dismissedIds.update(s => { const n = new Set(s); n.delete(friendshipId); return n; });
    const timer = setTimeout(() => {
      // Start fade-out animation
      this.fadingIds.update(s => { const n = new Set(s); n.add(friendshipId); return n; });
      // Remove from DOM after animation completes
      setTimeout(() => {
        this.dismissedIds.update(s => { const n = new Set(s); n.add(friendshipId); return n; });
        this.fadingIds.update(s => { const n = new Set(s); n.delete(friendshipId); return n; });
        this.timers.delete(friendshipId);
      }, FADE_OUT_MS);
    }, AUTO_DISMISS_MS);
    this.timers.set(friendshipId, timer);
  }
}
