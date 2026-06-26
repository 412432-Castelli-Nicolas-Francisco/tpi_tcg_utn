import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TopbarComponent } from './topbar.component';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { FriendService } from '../../../shared/services/friend.service';
import { ShopService } from '../../../shared/services/shop.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { GameService } from '../../../features/game/game-board/game.service';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { of } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

describe('TopbarComponent', () => {
  let fixture: ComponentFixture<TopbarComponent>;
  let component: TopbarComponent;

  beforeEach(async () => {
    const authSpy = jasmine.createSpyObj('AuthService', ['logout'], {
      currentUser$: of({ id: 1, username: 'ash', avatarUrl: null }),
    });
    const friendSpy = jasmine.createSpyObj('FriendService', [
      'openDrawer', 'closeDrawer', 'toggleDrawer', 'loadPendingRequests',
    ], {
      isDrawerOpen: signal(false),
      pendingRequestsCount: computed(() => 0),
      totalBadgeCount: computed(() => 0),
    });
    const shopSpy = jasmine.createSpyObj('ShopService', ['getBalance'], {
      balance: signal(500),
      coinDelta: signal(0),
    });
    const collectionSpy = jasmine.createSpyObj('CollectionService', ['getStats']);
    const logoutSpy = jasmine.createSpyObj('LogoutModalService', ['show']);
    const settingsSpy = jasmine.createSpyObj('SettingsModalService', ['show']);
    const gameSpy = jasmine.createSpyObj('GameService', ['loadActiveGame', 'clearActiveGame'], {
      activeGame: signal(null),
    });

    await TestBed.configureTestingModule({
      imports: [TopbarComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: authSpy },
        { provide: FriendService, useValue: friendSpy },
        { provide: ShopService, useValue: shopSpy },
        { provide: CollectionService, useValue: collectionSpy },
        { provide: LogoutModalService, useValue: logoutSpy },
        { provide: SettingsModalService, useValue: settingsSpy },
        { provide: GameService, useValue: gameSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(TopbarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('displayName uses username from currentUser', () => {
    expect(component.displayName()).toBe('ash');
  });

  it('userInitials() generates initials from username', () => {
    expect(component.userInitials()).toMatch(/^[A-Z]+$/);
  });

  it('coins() returns balance from shopService', () => {
    expect(component.coins()).toBe(500);
  });

  it('showUserMenu starts false', () => {
    expect(component.showUserMenu()).toBe(false);
  });

  it('toggleUserMenu() toggles showUserMenu', () => {
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.toggleUserMenu(e);
    expect(component.showUserMenu()).toBe(true);
    component.toggleUserMenu(e);
    expect(component.showUserMenu()).toBe(false);
  });

  it('onDocumentClick() closes all dropdowns', () => {
    component.showUserMenu.set(true);
    component.showNotificationsDropdown.set(true);
    component.onDocumentClick();
    expect(component.showUserMenu()).toBe(false);
    expect(component.showNotificationsDropdown()).toBe(false);
  });

  it('activeGame() is null initially', () => {
    expect(component.activeGame()).toBeNull();
  });

  it('isFriendsDrawerOpen() starts false', () => {
    expect(component.isFriendsDrawerOpen()).toBe(false);
  });

  it('coinDelta() returns 0 initially', () => {
    expect(component.coinDelta()).toBe(0);
  });

  it('showMobileMenu starts false', () => {
    expect(component.showMobileMenu()).toBe(false);
  });

  it('showActiveGameMenu starts false', () => {
    expect(component.showActiveGameMenu()).toBe(false);
  });

  it('showFinalizeConfirm starts false', () => {
    expect(component.showFinalizeConfirm()).toBe(false);
  });

  it('isFinalizing starts false', () => {
    expect(component.isFinalizing()).toBe(false);
  });

  it('finalizeError starts null', () => {
    expect(component.finalizeError()).toBeNull();
  });

  it('showNotificationsDropdown starts false', () => {
    expect(component.showNotificationsDropdown()).toBe(false);
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('toggleNotificationsDropdown() opens dropdown and closes user menu', () => {
    component.showUserMenu.set(true);
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.toggleNotificationsDropdown(e);
    expect(component.showNotificationsDropdown()).toBeTrue();
    expect(component.showUserMenu()).toBeFalse();
  });

  it('toggleNotificationsDropdown() closes dropdown when already open', () => {
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.showNotificationsDropdown.set(true);
    component.toggleNotificationsDropdown(e);
    expect(component.showNotificationsDropdown()).toBeFalse();
  });

  it('toggleActiveGameMenu() opens and closes others', () => {
    component.showUserMenu.set(true);
    component.showNotificationsDropdown.set(true);
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.toggleActiveGameMenu(e);
    expect(component.showActiveGameMenu()).toBeTrue();
    expect(component.showUserMenu()).toBeFalse();
    expect(component.showNotificationsDropdown()).toBeFalse();
  });

  it('toggleActiveGameMenu() closing resets finalizeConfirm', () => {
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.showActiveGameMenu.set(true);
    component.showFinalizeConfirm.set(true);
    component.toggleActiveGameMenu(e);
    expect(component.showFinalizeConfirm()).toBeFalse();
  });

  it('resumeActiveGame() does nothing when no active game', () => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    (gameSvc.activeGame as any).set(null);
    component.resumeActiveGame();
    expect(component.showActiveGameMenu()).toBeFalse();
  });

  it('openFinalizeConfirm() sets showFinalizeConfirm true', () => {
    component.openFinalizeConfirm();
    expect(component.showFinalizeConfirm()).toBeTrue();
    expect(component.finalizeError()).toBeNull();
  });

  it('cancelFinalize() closes confirm when not finalizing', () => {
    component.showFinalizeConfirm.set(true);
    component.cancelFinalize();
    expect(component.showFinalizeConfirm()).toBeFalse();
  });

  it('cancelFinalize() does nothing when isFinalizing', () => {
    component.isFinalizing.set(true);
    component.showFinalizeConfirm.set(true);
    component.cancelFinalize();
    expect(component.showFinalizeConfirm()).toBeTrue();
    component.isFinalizing.set(false);
  });

  it('confirmFinalize() does nothing when no active game', () => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    (gameSvc.activeGame as any).set(null);
    component.isFinalizing.set(false);
    component.confirmFinalize();
    expect(component.isFinalizing()).toBeFalse();
  });

  it('confirmFinalize() does nothing when already finalizing', () => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    (gameSvc.activeGame as any).set({ gameId: 1 });
    component.isFinalizing.set(true);
    component.confirmFinalize();
    expect(component.isFinalizing()).toBeTrue();
    component.isFinalizing.set(false);
    (gameSvc.activeGame as any).set(null);
  });

  it('toggleMobileMenu() toggles and resets other menus', () => {
    component.showUserMenu.set(true);
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.toggleMobileMenu(e);
    expect(component.showMobileMenu()).toBeTrue();
    expect(component.showUserMenu()).toBeFalse();
  });
});
