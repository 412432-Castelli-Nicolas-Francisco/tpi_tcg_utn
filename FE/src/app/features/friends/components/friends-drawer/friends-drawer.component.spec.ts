import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FriendsDrawerComponent } from './friends-drawer.component';
import { FriendService } from '../../../../shared/services/friend.service';
import { ChatService } from '../../../../shared/services/chat.service';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';

function makeFriend(overrides: any = {}) {
  return { id: 1, username: 'ash', status: 'online', avatarUrl: null, ...overrides };
}

describe('FriendsDrawerComponent', () => {
  let fixture: ComponentFixture<FriendsDrawerComponent>;
  let component: FriendsDrawerComponent;
  let friendSpy: jasmine.SpyObj<FriendService>;
  let chatSpy: jasmine.SpyObj<ChatService>;

  beforeEach(async () => {
    const friendsSignal = signal<any[]>([
      makeFriend({ id: 1, status: 'online' }),
      makeFriend({ id: 2, status: 'offline', username: 'brock' }),
    ]);
    const pendingSignal = signal<any[]>([]);

    friendSpy = jasmine.createSpyObj('FriendService', [
      'closeDrawer', 'toggleFriendsModal', 'acceptInvitation', 'declineInvitation',
      'removeFriend',
    ], {
      friends: friendsSignal,
      pendingRequestsCount: computed(() => 0),
      invitations: computed(() => []),
    });

    chatSpy = jasmine.createSpyObj('ChatService', ['openChat'], {
      unreadByFriendship: computed(() => ({})),
      conversations: computed(() => ({})),
    });

    await TestBed.configureTestingModule({
      imports: [FriendsDrawerComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: FriendService, useValue: friendSpy },
        { provide: ChatService, useValue: chatSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FriendsDrawerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('hasAnyFriends() returns true when friends exist', () => {
    expect(component.hasAnyFriends()).toBe(true);
  });

  it('onlineFriends() returns only online friends', () => {
    expect(component.onlineFriends().length).toBe(1);
    expect(component.onlineFriends()[0].status).toBe('online');
  });

  it('offlineFriends() returns only offline friends', () => {
    expect(component.offlineFriends().length).toBe(1);
  });

  it('close() calls friendService.closeDrawer()', () => {
    component.close();
    expect(friendSpy.closeDrawer).toHaveBeenCalled();
  });

  it('openModal() calls friendService.toggleFriendsModal()', () => {
    component.openModal();
    expect(friendSpy.toggleFriendsModal).toHaveBeenCalled();
  });

  it('toggleFriendActions() sets expandedFriendId', () => {
    component.toggleFriendActions(1);
    expect(component.expandedFriendId()).toBe(1);
  });

  it('toggleFriendActions() on same id collapses it', () => {
    component.toggleFriendActions(1);
    component.toggleFriendActions(1);
    expect(component.expandedFriendId()).toBeNull();
  });

  it('openChat() calls chatService.openChat()', () => {
    component.openChat(42);
    expect(chatSpy.openChat).toHaveBeenCalledWith(42);
  });

  it('removeFriend() sets pendingRemoveFriend', () => {
    const friend = makeFriend();
    component.removeFriend(friend as any);
    expect(component.pendingRemoveFriend()).toBe(friend as any);
  });

  it('onCancelRemoveFriend() clears pendingRemoveFriend', () => {
    component.pendingRemoveFriend.set(makeFriend() as any);
    component.onCancelRemoveFriend();
    expect(component.pendingRemoveFriend()).toBeNull();
  });

  it('isDismissing() returns false initially', () => {
    expect(component.isDismissing(99)).toBe(false);
  });
});
