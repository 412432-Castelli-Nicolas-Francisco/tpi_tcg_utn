import { TestBed } from '@angular/core/testing';
import { SocialNotificationService } from './social-notification.service';
import { FriendService } from './friend.service';
import { ChatService } from './chat.service';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';

describe('SocialNotificationService', () => {
  let service: SocialNotificationService;

  beforeEach(() => {
    const friendSpy = jasmine.createSpyObj('FriendService', [
      'appendRequest', 'markRequestsAsSeen', 'updatePresence',
    ], {
      friends: signal([]),
      pendingRequests: signal([]),
    });
    const chatSpy = jasmine.createSpyObj('ChatService', ['appendIncoming']);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: FriendService, useValue: friendSpy },
        { provide: ChatService, useValue: chatSpy },
        SocialNotificationService,
      ],
    });
    service = TestBed.inject(SocialNotificationService);
  });

  it('should be created', () => { expect(service).toBeTruthy(); });

  it('disconnect() does not throw when not connected', () => {
    expect(() => service.disconnect()).not.toThrow();
  });
});
