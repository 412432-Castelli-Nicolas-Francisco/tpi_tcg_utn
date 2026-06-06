import { Injectable, computed, signal } from '@angular/core';

import { Friend, FriendRequest, GameInvitation } from '../../features/friends/models/friends.models';

const MOCK_FRIENDS: Friend[] = [
  { id: 1, username: 'AshKetchum', status: 'in-game', avatarInitials: 'AK' },
  { id: 2, username: 'Misty', status: 'online', avatarInitials: 'MI' },
  { id: 3, username: 'Brock', status: 'away', avatarInitials: 'BR' },
  { id: 4, username: 'Gary', status: 'offline', avatarInitials: 'GA' },
  { id: 5, username: 'TeamRocket', status: 'offline', avatarInitials: 'TR' },
];

const MOCK_REQUESTS: FriendRequest[] = [
  { id: 1, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 2, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 3, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 4, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 5, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 6, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 7, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 8, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 9, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 10, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 11, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 12, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 13, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 14, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 15, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 16, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 17, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 18, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 19, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
  { id: 20, fromUsername: 'ProfOak', fromInitials: 'PO', sentAt: new Date().toISOString(), isSeen: false },
];

const MOCK_INVITATIONS: GameInvitation[] = [
  { id: 1, fromUsername: 'Gary', fromInitials: 'GA', mode: 'Ranked PvP', sentAt: new Date().toISOString(), isSeen: false },
];

@Injectable({ providedIn: 'root' })
export class FriendService {
  readonly isDrawerOpen = signal(false);

  readonly friends = signal<Friend[]>(MOCK_FRIENDS);
  readonly requests = signal<FriendRequest[]>(MOCK_REQUESTS);
  readonly invitations = signal<GameInvitation[]>(MOCK_INVITATIONS);

  readonly pendingRequestsCount = computed(() => this.requests().length);
  readonly pendingInvitationsCount = computed(() => this.invitations().length);
  readonly totalBadgeCount = computed(() => this.pendingRequestsCount() + this.pendingInvitationsCount());

  readonly unseenRequestsCount = computed(() => this.requests().filter(r => !r.isSeen).length);
  readonly unseenInvitationsCount = computed(() => this.invitations().filter(i => !i.isSeen).length);

  toggleDrawer(): void {
    this.isDrawerOpen.update((v) => !v);
  }

  closeDrawer(): void {
    this.isDrawerOpen.set(false);
  }

  markRequestsAsSeen(): void {
    this.requests.update((reqs) => reqs.map((r) => ({ ...r, isSeen: true })));
  }

  markInvitationsAsSeen(): void {
    this.invitations.update((inv) => inv.map((i) => ({ ...i, isSeen: true })));
  }

  acceptRequest(id: number): void {
    this.requests.update((reqs) => reqs.filter((r) => r.id !== id));
  }

  declineRequest(id: number): void {
    this.requests.update((reqs) => reqs.filter((r) => r.id !== id));
  }

  acceptInvitation(id: number): void {
    this.invitations.update((inv) => inv.filter((i) => i.id !== id));
  }

  declineInvitation(id: number): void {
    this.invitations.update((inv) => inv.filter((i) => i.id !== id));
  }
}
