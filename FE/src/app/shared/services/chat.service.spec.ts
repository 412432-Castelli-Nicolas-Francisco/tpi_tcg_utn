import { TestBed } from '@angular/core/testing';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { ChatService } from './chat.service';
import { AuthService } from '../../features/auth/shared/auth.service';
import { SocialNotificationService } from './social-notification.service';
import { environment } from '../../../environments/environment';

const BASE = `${environment.apiUrl}/friends`;

const MOCK_USER: any = { id: 10, username: 'ash' };

describe('ChatService', () => {
  let service: ChatService;
  let http: HttpTestingController;
  let authSpy: jasmine.SpyObj<AuthService>;
  let socialSpy: jasmine.SpyObj<SocialNotificationService>;

  beforeEach(() => {
    authSpy = jasmine.createSpyObj('AuthService', ['getCurrentUser']);
    authSpy.getCurrentUser.and.returnValue(MOCK_USER);
    socialSpy = jasmine.createSpyObj('SocialNotificationService', ['publish']);

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: authSpy },
        { provide: SocialNotificationService, useValue: socialSpy },
      ],
    });
    service = TestBed.inject(ChatService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('conversations, activeFriendshipId and unreadByFriendship are empty initially', () => {
    expect(service.conversations()).toEqual({});
    expect(service.activeFriendshipId()).toBeNull();
    expect(service.unreadByFriendship()).toEqual({});
  });

  it('totalUnreadCount() sums unread counts', () => {
    service.unreadByFriendship.set({ 1: 3, 2: 5 });
    expect(service.totalUnreadCount()).toBe(8);
  });

  it('activeMessages() returns messages for active friendship', () => {
    service.conversations.set({ 5: [{ id: 1 } as any] });
    service.activeFriendshipId.set(5);
    expect(service.activeMessages().length).toBe(1);
  });

  it('activeMessages() returns empty when no active friendship', () => {
    expect(service.activeMessages()).toEqual([]);
  });

  it('openChat() sets activeFriendshipId and loads history', () => {
    service.openChat(7);
    expect(service.activeFriendshipId()).toBe(7);
    http.expectOne(`${BASE}/7/messages/read`).flush({});
    http.expectOne(`${BASE}/7/messages?page=0&size=50`).flush({ messages: [] });
  });

  it('openChat() clears unread for the friendship', () => {
    service.unreadByFriendship.set({ 7: 3, 8: 1 });
    service.openChat(7);
    http.expectOne(`${BASE}/7/messages/read`).flush({});
    http.expectOne(`${BASE}/7/messages?page=0&size=50`).flush({ messages: [] });
    expect(service.unreadByFriendship()[7]).toBeUndefined();
    expect(service.unreadByFriendship()[8]).toBe(1);
  });

  it('openChat() does NOT re-fetch if history already loaded', () => {
    service.conversations.set({ 7: [{ id: 1 } as any] });
    service.openChat(7);
    http.expectOne(`${BASE}/7/messages/read`).flush({});
    http.expectNone(`${BASE}/7/messages?page=0&size=50`);
  });

  it('closeChat() clears activeFriendshipId', () => {
    service.activeFriendshipId.set(5);
    service.closeChat();
    expect(service.activeFriendshipId()).toBeNull();
  });

  it('loadUnreadCounts() fetches and sets unread counts', () => {
    service.loadUnreadCounts();
    http.expectOne(`${BASE}/messages/unread`).flush({ '1': 2, '5': 4 });
    expect(service.unreadByFriendship()[1]).toBe(2);
    expect(service.unreadByFriendship()[5]).toBe(4);
  });

  it('markAsRead() POSTs to read endpoint', () => {
    service.markAsRead(9);
    http.expectOne(`${BASE}/9/messages/read`).flush({});
  });

  it('loadHistory() fetches and merges messages', () => {
    service.loadHistory(3);
    http.expectOne(`${BASE}/3/messages?page=0&size=50`).flush({
      messages: [{ id: 101, content: 'hello', friendshipId: 3 }],
    });
    expect(service.conversations()[3][0].id).toBe(101);
  });

  it('sendMessage() does nothing for empty content', () => {
    service.sendMessage(1, '   ');
    expect(socialSpy.publish).not.toHaveBeenCalled();
  });

  it('sendMessage() publishes trimmed content via SocialNotificationService', () => {
    service.sendMessage(1, '  hello  ');
    expect(socialSpy.publish).toHaveBeenCalledWith('/app/chat/1/send', { content: 'hello' });
  });

  it('appendIncoming() adds message to conversations', () => {
    const notification: any = {
      message: { id: 200, friendshipId: 4, senderId: 99, content: 'hi' },
    };
    service.appendIncoming(notification);
    expect(service.conversations()[4][0].id).toBe(200);
  });

  it('appendIncoming() does not duplicate existing message', () => {
    service.conversations.set({ 4: [{ id: 200 } as any] });
    const notification: any = {
      message: { id: 200, friendshipId: 4, senderId: 99 },
    };
    service.appendIncoming(notification);
    expect(service.conversations()[4].length).toBe(1);
  });

  it('appendIncoming() increments unread for inactive friendship', () => {
    service.activeFriendshipId.set(5);
    const notification: any = {
      message: { id: 300, friendshipId: 4, senderId: 99 },
    };
    service.appendIncoming(notification);
    expect(service.unreadByFriendship()[4]).toBe(1);
  });

  it('appendIncoming() marks as read when message is in active chat', () => {
    service.activeFriendshipId.set(4);
    const notification: any = {
      message: { id: 400, friendshipId: 4, senderId: 99 },
    };
    service.appendIncoming(notification);
    http.expectOne(`${BASE}/4/messages/read`).flush({});
  });

  it('appendIncoming() does not increment unread for own message', () => {
    service.activeFriendshipId.set(9);
    const notification: any = {
      message: { id: 500, friendshipId: 3, senderId: 10 }, // senderId == currentUser.id
    };
    service.appendIncoming(notification);
    expect(service.unreadByFriendship()[3]).toBeUndefined();
  });

  // ── ramas adicionales ─────────────────────────────────────────────────────

  it('sendMessage() no hace nada si el contenido está vacío', () => {
    service.sendMessage(1, '   ');
    expect(socialSpy.publish).not.toHaveBeenCalled();
  });

  it('openChat() no llama loadHistory si la conversación ya existe', () => {
    service.conversations.set({ 7: [{ id: 1 } as any] });
    service.openChat(7);
    http.expectOne(`${BASE}/7/messages/read`).flush({});
    http.expectNone(`${BASE}/7/messages?page=0&size=50`);
  });

  it('loadUnreadCounts() maneja error sin propagarlo', () => {
    service.loadUnreadCounts();
    http.expectOne(`${BASE}/messages/unread`).flush({}, { status: 500, statusText: 'err' });
    // should not throw
  });

  it('loadHistory() maneja error sin propagarlo', () => {
    service.loadHistory(1);
    http.expectOne(`${BASE}/1/messages?page=0&size=50`).flush({}, { status: 500, statusText: 'err' });
    // should not throw
  });

  it('markAsRead() maneja error sin propagarlo', () => {
    service.markAsRead(1);
    http.expectOne(`${BASE}/1/messages/read`).flush({}, { status: 500, statusText: 'err' });
    // should not throw
  });
});
