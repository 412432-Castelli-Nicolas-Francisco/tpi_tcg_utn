import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { FriendService } from './friend.service';
import { ChatService } from './chat.service';
import { environment } from '../../../environments/environment';
import { FriendRequestNotification } from '../../features/friends/models/friends.models';

const BASE = `${environment.apiUrl}/friends`;

describe('FriendService', () => {
  let service: FriendService;
  let http: HttpTestingController;
  let chatServiceSpy: jasmine.SpyObj<ChatService>;
  let originalUseMocks: boolean;

  beforeEach(() => {
    originalUseMocks = environment.useMocks;
    chatServiceSpy = jasmine.createSpyObj('ChatService', ['appendIncoming'], {
      totalUnreadCount: jasmine.createSpy().and.returnValue(0),
      activeFriendshipId: jasmine.createSpy().and.returnValue(null),
    });

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ChatService, useValue: chatServiceSpy },
      ],
    });
    service = TestBed.inject(FriendService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    environment.useMocks = originalUseMocks;
    http.verify();
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('initialises with empty friends/requests/invitations', () => {
    expect(service.friends()).toEqual([]);
    expect(service.requests()).toEqual([]);
    expect(service.invitations()).toEqual([]);
  });

  it('toggleDrawer() flips isDrawerOpen', () => {
    expect(service.isDrawerOpen()).toBe(false);
    service.toggleDrawer();
    expect(service.isDrawerOpen()).toBe(true);
    service.toggleDrawer();
    expect(service.isDrawerOpen()).toBe(false);
  });

  it('closeDrawer() sets isDrawerOpen to false', () => {
    service.toggleDrawer();
    service.closeDrawer();
    expect(service.isDrawerOpen()).toBe(false);
  });

  it('closeDrawer() resets searchQuery', () => {
    service.searchQuery.set('pikachu');
    service.closeDrawer();
    expect(service.searchQuery()).toBe('');
  });

  it('loadFriends() fetches and maps friends from API', () => {
    service.loadFriends();
    const req = http.expectOne(BASE);
    req.flush([{ friendshipId: 10, friend: { username: 'Ash', presenceStatus: 'ONLINE', avatarUrl: null } }]);
    expect(service.friends()[0].username).toBe('Ash');
    expect(service.friends()[0].status).toBe('online');
  });

  it('loadFriends() maps PLAYING presenceStatus to in-game (no mode)', () => {
    service.loadFriends();
    http.expectOne(BASE).flush([{ friendshipId: 1, friend: { username: 'X', presenceStatus: 'PLAYING', avatarUrl: null } }]);
    expect(service.friends()[0].status).toBe('in-game');
    expect(service.friends()[0].gameMode).toBeUndefined();
  });

  it('loadFriends() maps PLAYING_ROOM presenceStatus to in-game/room', () => {
    service.loadFriends();
    http.expectOne(BASE).flush([{ friendshipId: 1, friend: { username: 'X', presenceStatus: 'PLAYING_ROOM', avatarUrl: null } }]);
    expect(service.friends()[0].status).toBe('in-game');
    expect(service.friends()[0].gameMode).toBe('room');
  });

  it('loadFriends() maps unknown presenceStatus to offline', () => {
    service.loadFriends();
    http.expectOne(BASE).flush([{ friendshipId: 1, friend: { username: 'X', presenceStatus: 'OFFLINE', avatarUrl: null } }]);
    expect(service.friends()[0].status).toBe('offline');
  });

  it('loadPendingRequests() fetches and maps requests', () => {
    service.loadPendingRequests();
    http.expectOne(`${BASE}/requests`).flush({
      received: [{ friendshipId: 5, from: { username: 'Gary' }, sentAt: '2024-01-01' }],
    });
    expect(service.requests()[0].fromUsername).toBe('Gary');
    expect(service.requests()[0].isSeen).toBe(false);
  });

  it('sendRequest() POSTs to API', () => {
    service.sendRequest('Brock').subscribe();
    const req = http.expectOne(`${BASE}/request`);
    expect(req.request.body).toEqual({ username: 'Brock' });
    req.flush({ friendshipId: 99, status: 'PENDING' });
  });

  it('acceptRequest() PUTs to accept endpoint', () => {
    service.acceptRequest(5);
    http.expectOne(`${BASE}/5/accept`).flush({});
    http.expectOne(BASE).flush([]);
    http.expectOne(`${BASE}/requests`).flush({ received: [] });
  });

  it('declineRequest() PUTs to reject endpoint', () => {
    service.declineRequest(5);
    http.expectOne(`${BASE}/5/reject`).flush({});
    http.expectOne(`${BASE}/requests`).flush({ received: [] });
  });

  it('removeFriend() DELETEs and reloads friends', () => {
    service.removeFriend(5);
    http.expectOne(`${BASE}/5`).flush({});
    http.expectOne(BASE).flush([]);
  });

  it('appendRequest() adds a request to the list', () => {
    const notification: FriendRequestNotification = {
      eventType: 'FRIEND_REQUEST_RECEIVED',
      friendshipId: 99,
      from: { id: 2, username: 'Misty', skillRating: 1000, presenceStatus: 'ONLINE' },
      sentAt: '2024-01-01',
    };
    service.appendRequest(notification);
    expect(service.requests().length).toBe(1);
    expect(service.requests()[0].fromUsername).toBe('Misty');
  });

  it('markRequestsAsSeen() marks all requests as seen', () => {
    service.appendRequest({
      eventType: 'FRIEND_REQUEST_RECEIVED', friendshipId: 1,
      from: { id: 1, username: 'X', skillRating: 0, presenceStatus: 'ONLINE' }, sentAt: '',
    });
    service.markRequestsAsSeen();
    expect(service.requests().every(r => r.isSeen)).toBe(true);
  });

  it('markInvitationsAsSeen() marks all invitations as seen', () => {
    service.invitations.set([{ id: 1, from: 'Y', isSeen: false } as any]);
    service.markInvitationsAsSeen();
    expect(service.invitations().every(i => i.isSeen)).toBe(true);
  });

  it('updateFriendPresence() updates status for matching username', () => {
    service.friends.set([{ id: 1, username: 'Ash', status: 'offline', avatarInitials: 'AS', avatarUrl: null }]);
    service.updateFriendPresence('Ash', 'online');
    expect(service.friends()[0].status).toBe('online');
  });

  it('updateFriendPresence() sets in-game status with game mode', () => {
    service.friends.set([{ id: 1, username: 'Ash', status: 'offline', avatarInitials: 'AS', avatarUrl: null }]);
    service.updateFriendPresence('Ash', 'in-game', 'ranked');
    expect(service.friends()[0].status).toBe('in-game');
    expect(service.friends()[0].gameMode).toBe('ranked');
  });

  it('acceptInvitation() removes invitation by id', () => {
    service.invitations.set([{ id: 7, from: 'X', isSeen: false } as any]);
    service.acceptInvitation(7);
    expect(service.invitations().length).toBe(0);
  });

  it('declineInvitation() removes invitation by id', () => {
    service.invitations.set([{ id: 8, from: 'Y', isSeen: false } as any]);
    service.declineInvitation(8);
    expect(service.invitations().length).toBe(0);
  });

  it('pendingRequestsCount() reflects requests length', () => {
    expect(service.pendingRequestsCount()).toBe(0);
    service.requests.set([{ id: 1 } as any, { id: 2 } as any]);
    expect(service.pendingRequestsCount()).toBe(2);
  });

  it('unseenRequestsCount() counts unseen requests', () => {
    service.requests.set([
      { id: 1, isSeen: false } as any,
      { id: 2, isSeen: true } as any,
    ]);
    expect(service.unseenRequestsCount()).toBe(1);
  });

  // ── useMocks=true paths ───────────────────────────────────────────────────

  it('loadFriends() usa datos mock cuando useMocks es true', fakeAsync(() => {
    environment.useMocks = true;
    service.loadFriends();
    tick(environment.mockDelayMs);
    // Mock returns predefined friends — just check it doesn't make HTTP calls
    http.expectNone(BASE);
    expect(service.friends().length).toBeGreaterThan(0);
  }));

  it('loadPendingRequests() usa datos mock cuando useMocks es true', fakeAsync(() => {
    environment.useMocks = true;
    service.loadPendingRequests();
    tick(environment.mockDelayMs);
    http.expectNone(`${BASE}/requests`);
  }));

  it('sendRequest() retorna mock cuando useMocks es true', fakeAsync(() => {
    environment.useMocks = true;
    let result: any;
    service.sendRequest('Ash').subscribe(r => result = r);
    tick(environment.mockDelayMs);
    expect(result.status).toBe('PENDING');
  }));

  it('acceptRequest() aplica mock cuando useMocks es true', () => {
    environment.useMocks = true;
    service.requests.set([{ id: 5, friendshipId: 5, fromUsername: 'X', fromInitials: 'X', sentAt: '', isSeen: false }]);
    service.acceptRequest(5);
    expect(service.requests().length).toBe(0);
  });

  it('declineRequest() aplica mock cuando useMocks es true', () => {
    environment.useMocks = true;
    service.requests.set([{ id: 3, friendshipId: 3, fromUsername: 'Y', fromInitials: 'Y', sentAt: '', isSeen: false }]);
    service.declineRequest(3);
    expect(service.requests().length).toBe(0);
  });

  it('removeFriend() aplica mock cuando useMocks es true', () => {
    environment.useMocks = true;
    service.friends.set([{ id: 7, username: 'Z', status: 'online', avatarInitials: 'ZZ', avatarUrl: null }]);
    service.removeFriend(7);
    expect(service.friends().length).toBe(0);
  });

  // ── error paths ────────────────────────────────────────────────────────────

  it('loadFriends() maneja errores del servidor sin propagarlos', () => {
    service.loadFriends();
    http.expectOne(BASE).flush({}, { status: 500, statusText: 'error' });
    expect(service.friends()).toEqual([]);
  });

  it('loadPendingRequests() maneja errores del servidor', () => {
    service.loadPendingRequests();
    http.expectOne(`${BASE}/requests`).flush({}, { status: 500, statusText: 'error' });
    expect(service.requests()).toEqual([]);
  });

  it('acceptRequest() maneja errores sin crash', () => {
    service.acceptRequest(99);
    http.expectOne(`${BASE}/99/accept`).flush({}, { status: 500, statusText: 'error' });
  });

  it('declineRequest() maneja errores sin crash', () => {
    service.declineRequest(99);
    http.expectOne(`${BASE}/99/reject`).flush({}, { status: 500, statusText: 'error' });
  });

  it('removeFriend() maneja errores sin crash', () => {
    service.removeFriend(99);
    http.expectOne(`${BASE}/99`).flush({}, { status: 500, statusText: 'error' });
  });
});
