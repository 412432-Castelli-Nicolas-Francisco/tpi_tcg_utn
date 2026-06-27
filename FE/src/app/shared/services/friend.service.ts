import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, tap } from 'rxjs';
import { delay } from 'rxjs/operators';

import {
  ApiFriendListItem,
  ApiFriendSummary,
  ApiPendingRequestItem,
  ApiPendingRequestsResponse,
  Friend,
  FriendRequest,
  FriendRequestNotification,
  FriendshipCreatedResponse,
  GameInvitation,
  GameMode,
  mapPresenceStatus,
} from '../../features/friends/models/friends.models';

export type OnlineStatus = Friend['status'];
import { environment } from '../../../environments/environment';
import { ChatService } from './chat.service';

const MOCK_FRIENDS: Friend[] = [
  { id: 1, username: 'AshKetchum', status: 'in-game', avatarInitials: 'AK', avatarUrl: null },
  { id: 2, username: 'Misty', status: 'online', avatarInitials: 'MI', avatarUrl: null },
  { id: 3, username: 'Brock', status: 'offline', avatarInitials: 'BR', avatarUrl: null },
  { id: 4, username: 'Gary', status: 'offline', avatarInitials: 'GA', avatarUrl: null },
];

const MOCK_REQUESTS: FriendRequest[] = [
  {
    id: 1,
    friendshipId: 1,
    fromUsername: 'ProfOak',
    fromInitials: 'PO',
    sentAt: new Date().toISOString(),
    isSeen: false,
  },
];


@Injectable({ providedIn: 'root' })
export class FriendService {
  readonly isDrawerOpen = signal(false);
  readonly searchQuery = signal('');

  private readonly http = inject(HttpClient);
  private readonly chatService = inject(ChatService);
  private readonly apiUrl = `${environment.apiUrl}/friends`;

  readonly friends = signal<Friend[]>([]);
  readonly requests = signal<FriendRequest[]>([]);
  readonly invitations = signal<GameInvitation[]>([]);

  readonly pendingRequestsCount = computed(() => this.requests().length);
  readonly pendingInvitationsCount = computed(() => this.invitations().length);
  readonly totalBadgeCount = computed(() =>
    this.pendingRequestsCount() + this.pendingInvitationsCount() + this.chatService.totalUnreadCount()
  );

  readonly unseenRequestsCount = computed(() => this.requests().filter(r => !r.isSeen).length);
  readonly unseenInvitationsCount = computed(() => this.invitations().filter(i => !i.isSeen).length);

  readonly contextMenuState = signal<{ friend: Friend; x: number; y: number } | null>(null);
  readonly pendingContextRemoveFriend = signal<Friend | null>(null);

  openContextMenu(friend: Friend, x: number, y: number): void {
    this.contextMenuState.set({ friend, x, y });
  }

  closeContextMenu(): void {
    this.contextMenuState.set(null);
  }

  toggleDrawer(): void {
    if (this.isDrawerOpen() && this.chatService.activeFriendshipId()) return;
    this.isDrawerOpen.update((v) => !v);
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
    this.searchQuery.set('');
  }

  loadFriends(): void {
    if (environment.useMocks) {
      of(MOCK_FRIENDS)
        .pipe(delay(environment.mockDelayMs))
        .subscribe(data => this.friends.set(data));
      return;
    }
    this.http.get<ApiFriendListItem[]>(this.apiUrl).subscribe({
      next: items => this.friends.set(items.map(item => this.mapToFriend(item.friendshipId, item.friend))),
      error: err => console.error('[FriendService] loadFriends failed', err),
    });
  }

  loadPendingRequests(): void {
    if (environment.useMocks) {
      of(MOCK_REQUESTS)
        .pipe(delay(environment.mockDelayMs))
        .subscribe(data => this.requests.set(data));
      return;
    }
    this.http.get<ApiPendingRequestsResponse>(`${this.apiUrl}/requests`).subscribe({
      next: res => this.requests.set(res.received.map(item => this.mapToFriendRequest(item))),
      error: err => console.error('[FriendService] loadPendingRequests failed', err),
    });
  }

  sendRequest(username: string): Observable<FriendshipCreatedResponse> {
    if (environment.useMocks) {
      return of({ friendshipId: Date.now(), status: 'PENDING' }).pipe(delay(environment.mockDelayMs));
    }
    return this.http.post<FriendshipCreatedResponse>(`${this.apiUrl}/request`, { username });
  }

  acceptRequest(friendshipId: number): void {
    if (environment.useMocks) {
      this.requests.update(reqs => reqs.filter(r => r.friendshipId !== friendshipId));
      return;
    }
    this.http.put(`${this.apiUrl}/${friendshipId}/accept`, {}).subscribe({
      next: () => { this.loadPendingRequests(); this.loadFriends(); },
      error: err => console.error('[FriendService] acceptRequest failed', err),
    });
  }

  declineRequest(friendshipId: number): void {
    if (environment.useMocks) {
      this.requests.update(reqs => reqs.filter(r => r.friendshipId !== friendshipId));
      return;
    }
    this.http.put(`${this.apiUrl}/${friendshipId}/reject`, {}).subscribe({
      next: () => this.loadPendingRequests(),
      error: err => console.error('[FriendService] declineRequest failed', err),
    });
  }

  removeFriend(friendshipId: number): void {
    if (environment.useMocks) {
      this.friends.update(list => list.filter(f => f.id !== friendshipId));
      return;
    }
    this.http.delete(`${this.apiUrl}/${friendshipId}`).subscribe({
      next: () => this.loadFriends(),
      error: err => console.error('[FriendService] removeFriend failed', err),
    });
  }

  appendRequest(notification: FriendRequestNotification): void {
    const req: FriendRequest = {
      id: notification.friendshipId,
      friendshipId: notification.friendshipId,
      fromUsername: notification.from.username,
      fromInitials: notification.from.username.substring(0, 2).toUpperCase(),
      sentAt: notification.sentAt,
      isSeen: false,
    };
    this.requests.update(reqs => [...reqs, req]);
  }

  markRequestsAsSeen(): void {
    this.requests.update(reqs => reqs.map(r => ({ ...r, isSeen: true })));
  }

  markInvitationsAsSeen(): void {
    this.invitations.update(inv => inv.map(i => ({ ...i, isSeen: true })));
  }

  updateFriendPresence(username: string, status: OnlineStatus, gameMode?: GameMode): void {
    this.friends.update(list =>
      list.map(f => f.username === username ? { ...f, status, gameMode } : f)
    );
  }

  acceptInvitation(id: number): void {
    this.invitations.update(inv => inv.filter(i => i.id !== id));
  }

  declineInvitation(id: number): void {
    this.invitations.update(inv => inv.filter(i => i.id !== id));
  }

  /** Clears all per-user friend state. Call on logout so a new user does not inherit it. */
  reset(): void {
    this.friends.set([]);
    this.requests.set([]);
    this.invitations.set([]);
    this.isDrawerOpen.set(false);
    this.searchQuery.set('');
    this.contextMenuState.set(null);
    this.pendingContextRemoveFriend.set(null);
  }

  // -------------------------------------------------------------------------

  private mapToFriend(friendshipId: number, summary: ApiFriendSummary): Friend {
    const { status, gameMode } = mapPresenceStatus(summary.presenceStatus);
    return {
      id: friendshipId,
      username: summary.username,
      status,
      gameMode,
      avatarInitials: summary.username.substring(0, 2).toUpperCase(),
      avatarUrl: summary.avatarUrl ?? null,
    };
  }

  private mapToFriendRequest(item: ApiPendingRequestItem): FriendRequest {
    return {
      id: item.friendshipId,
      friendshipId: item.friendshipId,
      fromUsername: item.from.username,
      fromInitials: item.from.username.substring(0, 2).toUpperCase(),
      sentAt: item.sentAt,
      isSeen: false,
    };
  }
}
