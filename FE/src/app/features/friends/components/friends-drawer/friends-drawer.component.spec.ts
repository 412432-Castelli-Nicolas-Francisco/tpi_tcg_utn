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
      'closeDrawer', 'acceptInvitation', 'declineInvitation', 'removeFriend', 'sendRequest',
      'openContextMenu', 'closeContextMenu',
    ], {
      friends: friendsSignal,
      requests: pendingSignal,
      invitations: computed(() => []),
      searchQuery: signal(''),
    });

    chatSpy = jasmine.createSpyObj('ChatService', ['openChat'], {
      unreadByFriendship: computed(() => ({})),
      conversations: computed(() => ({})),
      activeFriendshipId: signal(null),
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

  it('unassignedFriends() returns non-offline friends not in folders', () => {
    expect(component.unassignedFriends().length).toBe(1);
    expect(component.unassignedFriends()[0].status).toBe('online');
  });

  it('allOfflineFriends() returns only offline friends', () => {
    expect(component.allOfflineFriends().length).toBe(1);
  });

  it('close() calls friendService.closeDrawer()', () => {
    component.close();
    expect(friendSpy.closeDrawer).toHaveBeenCalled();
  });

  it('toggleAddFriend() flips addFriendOpen', () => {
    expect(component.addFriendOpen()).toBe(false);
    component.toggleAddFriend();
    expect(component.addFriendOpen()).toBe(true);
  });

  it('offlineCollapsed starts true and can be toggled', () => {
    expect(component.offlineCollapsed()).toBe(true);
    component.offlineCollapsed.update(v => !v);
    expect(component.offlineCollapsed()).toBe(false);
  });

  it('onContextMenu() sets contextMenuFriendId and coordinates', () => {
    const friend = makeFriend();
    const event = new MouseEvent('contextmenu', { clientX: 100, clientY: 200, bubbles: true });
    Object.defineProperty(event, 'preventDefault', { value: jasmine.createSpy() });
    Object.defineProperty(event, 'stopPropagation', { value: jasmine.createSpy() });
    component.onContextMenu(event, friend as any);
    expect(friendSpy.openContextMenu).toHaveBeenCalledWith(friend as any, 100, 200);
  });

  it('onContextMenu() prevents the default browser menu', () => {
    const friend = makeFriend();
    const event = new MouseEvent('contextmenu', { clientX: 100, clientY: 200 });
    const preventDefault = jasmine.createSpy();
    Object.defineProperty(event, 'preventDefault', { value: preventDefault });
    Object.defineProperty(event, 'stopPropagation', { value: jasmine.createSpy() });
    component.onContextMenu(event, friend as any);
    expect(preventDefault).toHaveBeenCalled();
  });

  it('openChat() calls chatService.openChat()', () => {
    component.openChat(42);
    expect(chatSpy.openChat).toHaveBeenCalledWith(42);
  });

  it('statusText() returns the plain status label when not in-game', () => {
    const friend = { ...makeFriend(), status: 'online' };
    expect(component.statusText(friend as any)).toBe(component.statusLabel['online']);
  });

  it('statusText() appends the game mode for in-game friends', () => {
    const friend = { ...makeFriend(), status: 'in-game', gameMode: 'ranked' };
    const text = component.statusText(friend as any);
    expect(text).toContain(component.statusLabel['in-game']);
    expect(text).toContain('·');
  });

  it('isDismissing() returns false initially', () => {
    expect(component.isDismissing(99)).toBe(false);
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('declineInvitation() marks the id as dismissing and calls the service after the animation', () => {
    jasmine.clock().install();
    component.declineInvitation(5);
    expect(component.isDismissing(5)).toBeTrue();
    expect(friendSpy.declineInvitation).not.toHaveBeenCalled();
    jasmine.clock().tick(300);
    expect(friendSpy.declineInvitation).toHaveBeenCalledWith(5);
    expect(component.isDismissing(5)).toBeFalse();
    jasmine.clock().uninstall();
  });

  it('acceptInvitation() calls the service after the animation', () => {
    jasmine.clock().install();
    component.acceptInvitation(7);
    expect(component.isDismissing(7)).toBeTrue();
    jasmine.clock().tick(300);
    expect(friendSpy.acceptInvitation).toHaveBeenCalledWith(7);
    jasmine.clock().uninstall();
  });
});
