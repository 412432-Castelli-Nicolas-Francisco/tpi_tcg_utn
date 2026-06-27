import { HttpClient } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../features/auth/shared/auth.service';
import {
  DirectMessage,
  DirectMessageHistoryResponse,
  DirectMessageNotification,
} from '../../features/friends/models/friends.models';
import { SocialNotificationService } from './social-notification.service';

@Injectable({ providedIn: 'root' })
export class ChatService {
  private readonly http = inject(HttpClient);
  private readonly injector = inject(Injector);
  private readonly authService = inject(AuthService);
  private readonly apiUrl = `${environment.apiUrl}/friends`;

  readonly conversations = signal<Record<number, DirectMessage[]>>({});
  readonly activeFriendshipId = signal<number | null>(null);
  readonly unreadByFriendship = signal<Record<number, number>>({});
  readonly isChatMinimized = signal(false);
  readonly hasNewWhileMinimized = signal(false);
  readonly newWhileMinimizedCount = signal(0);

  private historyLoaded = new Set<number>();

  readonly activeMessages = computed(() => {
    const friendshipId = this.activeFriendshipId();
    return friendshipId !== null ? this.conversations()[friendshipId] ?? [] : [];
  });

  readonly totalUnreadCount = computed(() =>
    Object.values(this.unreadByFriendship()).reduce((sum, count) => sum + count, 0)
  );

  openChat(friendshipId: number): void {
    this.activeFriendshipId.set(friendshipId);
    this.isChatMinimized.set(false);
    this.unreadByFriendship.update(({ [friendshipId]: _removed, ...rest }) => rest);
    this.markAsRead(friendshipId);
    if (!this.historyLoaded.has(friendshipId)) {
      this.historyLoaded.add(friendshipId);
      this.loadHistory(friendshipId);
    }
  }

  closeChat(): void {
    const activeId = this.activeFriendshipId();
    const pendingCount = this.newWhileMinimizedCount();
    if (activeId !== null && pendingCount > 0) {
      this.unreadByFriendship.update(map => ({
        ...map,
        [activeId]: (map[activeId] ?? 0) + pendingCount,
      }));
    }
    this.activeFriendshipId.set(null);
    this.isChatMinimized.set(false);
    this.hasNewWhileMinimized.set(false);
    this.newWhileMinimizedCount.set(0);
  }

  toggleMinimize(): void {
    const minimizing = !this.isChatMinimized();
    this.isChatMinimized.set(minimizing);
    if (!minimizing) {
      this.hasNewWhileMinimized.set(false);
      this.newWhileMinimizedCount.set(0);
    }
  }

  loadUnreadCounts(): void {
    this.http.get<Record<string, number>>(`${this.apiUrl}/messages/unread`).subscribe({
      next: counts => this.unreadByFriendship.set(
        Object.fromEntries(Object.entries(counts).map(([id, count]) => [Number(id), count]))
      ),
      error: err => console.error('[ChatService] loadUnreadCounts failed', err),
    });
  }

  markAsRead(friendshipId: number): void {
    this.http.post(`${this.apiUrl}/${friendshipId}/messages/read`, {}).subscribe({
      error: err => console.error('[ChatService] markAsRead failed', err),
    });
  }

  loadHistory(friendshipId: number): void {
    this.http
      .get<DirectMessageHistoryResponse>(`${this.apiUrl}/${friendshipId}/messages?page=0&size=50`)
      .subscribe({
        next: res => this.conversations.update(map => {
          const extra = (map[friendshipId] ?? []).filter(
            m => !res.messages.some(rm => rm.id === m.id)
          );
          return { ...map, [friendshipId]: [...res.messages, ...extra] };
        }),
        error: err => console.error('[ChatService] loadHistory failed', err),
      });
  }

  sendMessage(friendshipId: number, content: string): void {
    const trimmed = content.trim();
    if (!trimmed) return;
    this.injector
      .get(SocialNotificationService)
      .publish(`/app/chat/${friendshipId}/send`, { content: trimmed });
  }

  /** Clears all per-user chat state. Call on logout so a new user does not inherit it. */
  reset(): void {
    this.conversations.set({});
    this.activeFriendshipId.set(null);
    this.unreadByFriendship.set({});
    this.isChatMinimized.set(false);
    this.hasNewWhileMinimized.set(false);
    this.newWhileMinimizedCount.set(0);
    this.historyLoaded.clear();
  }

  appendIncoming(notification: DirectMessageNotification): void {
    const message = notification.message;
    let isDuplicate = false;
    this.conversations.update(map => {
      const existing = map[message.friendshipId] ?? [];
      if (existing.some(m => m.id === message.id)) {
        isDuplicate = true;
        return map;
      }
      return { ...map, [message.friendshipId]: [...existing, message] };
    });

    if (isDuplicate) return;

    const isOwnMessage = message.senderId === this.authService.getCurrentUser()?.id;
    if (!isOwnMessage) {
      if (this.activeFriendshipId() === message.friendshipId) {
        if (this.isChatMinimized()) {
          this.hasNewWhileMinimized.set(true);
          this.newWhileMinimizedCount.update(n => n + 1);
        } else {
          this.markAsRead(message.friendshipId);
        }
      } else {
        this.unreadByFriendship.update(map => ({
          ...map,
          [message.friendshipId]: (map[message.friendshipId] ?? 0) + 1,
        }));
      }
    }
  }
}
