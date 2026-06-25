import { TestBed } from '@angular/core/testing';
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

  beforeEach(() => {
    chatServiceSpy = jasmine.createSpyObj('ChatService', ['appendIncoming'], {
      totalUnreadCount: jasmine.createSpy().and.returnValue(0),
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

  afterEach(() => http.verify());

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

  it('toggleFriendsModal() flips isFriendsModalOpen', () => {
    service.toggleFriendsModal();
    expect(service.isFriendsModalOpen()).toBe(true);
  });

  it('closeFriendsModal() closes and clears searchQuery', () => {
    service.toggleFriendsModal();
    service.searchQuery.set('pikachu');
    service.closeFriendsModal();
    expect(service.isFriendsModalOpen()).toBe(false);
    expect(service.searchQuery()).toBe('');
  });

  it('loadFriends() fetches and maps friends from API', () => {
    service.loadFriends();
    const req = http.expectOne(BASE);
    req.flush([{ friendshipId: 10, friend: { username: 'Ash', presenceStatus: 'ONLINE', avatarUrl: null } }]);
    expect(service.friends()[0].username).toBe('Ash');
    expect(service.friends()[0].status).toBe('online');
  });

  it('loadFriends() maps PLAYING presenceStatus to playing', () => {
    service.loadFriends();
    http.expectOne(BASE).flush([{ friendshipId: 1, friend: { username: 'X', presenceStatus: 'PLAYING', avatarUrl: null } }]);
    expect(service.friends()[0].status).toBe('playing');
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
    service.friends.set([{ id: 1, username: 'Ash', status: 'offline', avatarInitials: 'AS' }]);
    service.updateFriendPresence('Ash', 'online');
    expect(service.friends()[0].status).toBe('online');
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
});
