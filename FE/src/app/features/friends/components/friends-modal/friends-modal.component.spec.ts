import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FriendsModalComponent } from './friends-modal.component';
import { FriendService } from '../../../../shared/services/friend.service';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('FriendsModalComponent', () => {
  let fixture: ComponentFixture<FriendsModalComponent>;
  let component: FriendsModalComponent;
  let friendSpy: jasmine.SpyObj<FriendService>;

  beforeEach(async () => {
    friendSpy = jasmine.createSpyObj('FriendService', [
      'loadFriends', 'loadPendingRequests', 'closeFriendsModal', 'toggleFriendsModal',
      'sendFriendRequest', 'acceptInvitation', 'declineInvitation', 'cancelRequest',
    ], {
      isFriendsModalOpen: signal(true),
      friends: computed(() => []),
      requests: computed(() => []),
      invitations: computed(() => []),
    });

    await TestBed.configureTestingModule({
      imports: [FriendsModalComponent],
      providers: [
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FriendService, useValue: friendSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FriendsModalComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('isOpen reflects friendService.isFriendsModalOpen()', () => {
    expect(component.isOpen()).toBe(true);
  });

  it('hasAnyFriends() is false when no friends', () => {
    expect(component.hasAnyFriends()).toBe(false);
  });

  it('hasAnyRequests() is false when no requests', () => {
    expect(component.hasAnyRequests()).toBe(false);
  });

  it('hasAnyInvitations() is false when no invitations', () => {
    expect(component.hasAnyInvitations()).toBe(false);
  });

  it('close() calls friendService.closeFriendsModal()', () => {
    component.close();
    expect(friendSpy.closeFriendsModal).toHaveBeenCalled();
  });

  it('addFriendStatus starts idle', () => {
    expect(component.addFriendStatus()).toBe('idle');
  });

  it('addFriendError starts empty', () => {
    expect(component.addFriendError()).toBe('');
  });
});
