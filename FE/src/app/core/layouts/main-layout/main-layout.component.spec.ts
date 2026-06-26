import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MainLayoutComponent } from './main-layout.component';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { LauncherCanvasService } from '../../services/launcher-canvas.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { RouteMusicService } from '../../../shared/services/route-music.service';
import { ShopService } from '../../../shared/services/shop.service';
import { ChatService } from '../../../shared/services/chat.service';
import { FriendService } from '../../../shared/services/friend.service';
import { SocialNotificationService } from '../../../shared/services/social-notification.service';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { GameService } from '../../../features/game/game-board/game.service';
import { signal, computed } from '@angular/core';
import { of } from 'rxjs';

describe('MainLayoutComponent', () => {
  let fixture: ComponentFixture<MainLayoutComponent>;
  let component: MainLayoutComponent;

  beforeEach(async () => {
    const canvasSpy = jasmine.createSpyObj('LauncherCanvasService', ['init', 'destroy', 'resume', 'pause']);
    const logoutSpy = jasmine.createSpyObj('LogoutModalService', ['show', 'hide', 'confirm'], {
      isOpen: signal(false),
      modalConfig: signal(null),
    });
    const settingsSpy = jasmine.createSpyObj('SettingsModalService', ['show', 'hide'], {
      isOpen: signal(false),
    });
    const musicSpy = jasmine.createSpyObj('RouteMusicService', ['init']);
    const shopSpy = jasmine.createSpyObj('ShopService', { getBalance: of(500) }, {
      balance: signal(0),
      coinDelta: signal(0),
    });
    const chatSpy = jasmine.createSpyObj('ChatService', ['connect', 'disconnect', 'loadUnreadCounts'], {
      conversations: computed(() => ({})),
      totalUnreadCount: computed(() => 0),
      activeFriendshipId: signal(null),
      unreadByFriendship: signal({}),
    });
    const friendSpy = jasmine.createSpyObj('FriendService', [
      'loadFriends', 'loadPendingRequests', 'openDrawer', 'closeDrawer', 'closeContextMenu',
    ], {
      friends: computed(() => []),
      requests: computed(() => []),
      invitations: computed(() => []),
      isDrawerOpen: signal(false),
      searchQuery: signal(''),
      pendingRequestsCount: computed(() => 0),
      totalBadgeCount: computed(() => 0),
      contextMenuState: signal(null),
      pendingContextRemoveFriend: signal(null),
    });
    const socialSpy = jasmine.createSpyObj('SocialNotificationService', ['connect', 'disconnect']);
    const authSpy = jasmine.createSpyObj('AuthService', ['getCurrentUser', 'logout'], {
      currentUser$: of({ id: 1, username: 'ash', avatarUrl: null }),
    });
    const gameSpy = jasmine.createSpyObj('GameService', ['loadActiveGame', 'clearActiveGame'], {
      activeGame: signal(null),
    });

    await TestBed.configureTestingModule({
      imports: [MainLayoutComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LauncherCanvasService, useValue: canvasSpy },
        { provide: LogoutModalService, useValue: logoutSpy },
        { provide: SettingsModalService, useValue: settingsSpy },
        { provide: RouteMusicService, useValue: musicSpy },
        { provide: ShopService, useValue: shopSpy },
        { provide: ChatService, useValue: chatSpy },
        { provide: FriendService, useValue: friendSpy },
        { provide: SocialNotificationService, useValue: socialSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: GameService, useValue: gameSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => component.ngOnDestroy());

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('entryParticles has 22 items', () => { expect(component.entryParticles.length).toBe(22); });
  it('showEntryTransition starts false', () => { expect(component.showEntryTransition()).toBe(false); });
});
