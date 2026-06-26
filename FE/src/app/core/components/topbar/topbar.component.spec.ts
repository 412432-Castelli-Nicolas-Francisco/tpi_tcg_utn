import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TopbarComponent } from './topbar.component';
import { AuthService } from '../../../features/auth/shared/auth.service';
import { FriendService } from '../../../shared/services/friend.service';
import { ShopService } from '../../../shared/services/shop.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { LogoutModalService } from '../../services/logout-modal.service';
import { SettingsModalService } from '../../services/settings-modal.service';
import { GameService } from '../../../features/game/game-board/game.service';
import { Router, provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { signal, computed } from '@angular/core';
import { of, throwError } from 'rxjs';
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
      requests: computed(() => []),
      invitations: computed(() => []),
      unseenRequestsCount: computed(() => 0),
      pendingInvitationsCount: computed(() => 0),
    });
    const shopSpy = jasmine.createSpyObj('ShopService', ['getBalance'], {
      balance: signal(500),
      coinDelta: signal(0),
    });
    const collectionSpy = jasmine.createSpyObj('CollectionService', ['getStats', 'getCollectionView', 'getMyCollection']);
    const logoutSpy = jasmine.createSpyObj('LogoutModalService', ['show']);
    const settingsSpy = jasmine.createSpyObj('SettingsModalService', ['show']);
    const gameSpy = jasmine.createSpyObj('GameService', ['loadActiveGame', 'clearActiveGame', 'processAction'], {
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

  // ── prefetchRoute ──────────────────────────────────────────────────────────

  it('prefetchRoute collection llama getCollectionView', () => {
    const collectionSvc = TestBed.inject(CollectionService) as jasmine.SpyObj<CollectionService>;
    collectionSvc.getCollectionView.and.returnValue(of({} as any));
    component.prefetchRoute('collection');
    expect(collectionSvc.getCollectionView).toHaveBeenCalled();
  });

  it('prefetchRoute decks llama getMyCollection', () => {
    const collectionSvc = TestBed.inject(CollectionService) as jasmine.SpyObj<CollectionService>;
    collectionSvc.getMyCollection.and.returnValue(of([] as any));
    component.prefetchRoute('decks');
    expect(collectionSvc.getMyCollection).toHaveBeenCalled();
  });

  it('prefetchRoute otro id no llama nada', () => {
    const collectionSvc = TestBed.inject(CollectionService) as jasmine.SpyObj<CollectionService>;
    component.prefetchRoute('home');
    expect(collectionSvc.getCollectionView).not.toHaveBeenCalled();
    expect(collectionSvc.getMyCollection).not.toHaveBeenCalled();
  });

  // ── goToShopCoins ─────────────────────────────────────────────────────────

  it('goToShopCoins() navega al shop con tab=coins', () => {
    const router = TestBed.inject(Router);
    const navSpy = spyOn(router, 'navigate');
    component.goToShopCoins();
    expect(navSpy).toHaveBeenCalledWith(['/launcher/shop'], { queryParams: { tab: 'coins' } });
  });

  // ── toggleFriendsDrawer ───────────────────────────────────────────────────

  it('toggleFriendsDrawer() llama friendService.toggleDrawer', () => {
    const friendSvc = TestBed.inject(FriendService) as jasmine.SpyObj<FriendService>;
    component.showNotificationsDropdown.set(true);
    component.showUserMenu.set(true);
    const e = { stopPropagation: () => {} } as MouseEvent;
    component.toggleFriendsDrawer(e);
    expect(friendSvc.toggleDrawer).toHaveBeenCalled();
    expect(component.showNotificationsDropdown()).toBeFalse();
    expect(component.showUserMenu()).toBeFalse();
  });

  // ── dismissActiveGame ─────────────────────────────────────────────────────

  it('dismissActiveGame() limpia el active game y cierra menú', () => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    component.showActiveGameMenu.set(true);
    component.showFinalizeConfirm.set(true);
    component.dismissActiveGame();
    expect(gameSvc.clearActiveGame).toHaveBeenCalled();
    expect(component.showActiveGameMenu()).toBeFalse();
    expect(component.showFinalizeConfirm()).toBeFalse();
  });

  // ── openSettings / logout ─────────────────────────────────────────────────

  it('openSettings() muestra el modal de settings y cierra user menu', () => {
    const settingsSvc = TestBed.inject(SettingsModalService) as jasmine.SpyObj<SettingsModalService>;
    component.showUserMenu.set(true);
    component.openSettings();
    expect(settingsSvc.show).toHaveBeenCalled();
    expect(component.showUserMenu()).toBeFalse();
  });

  it('logout() muestra el modal de logout y cierra user menu', () => {
    const logoutSvc = TestBed.inject(LogoutModalService) as jasmine.SpyObj<LogoutModalService>;
    component.showUserMenu.set(true);
    component.logout();
    expect(logoutSvc.show).toHaveBeenCalled();
    expect(component.showUserMenu()).toBeFalse();
  });

  // ── resumeActiveGame ──────────────────────────────────────────────────────

  it('resumeActiveGame() navega al juego activo', () => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    const router = TestBed.inject(Router);
    const navSpy = spyOn(router, 'navigate');
    (gameSvc.activeGame as any).set({ gameId: 42 });
    component.resumeActiveGame();
    expect(navSpy).toHaveBeenCalledWith(['/game', 42]);
    (gameSvc.activeGame as any).set(null);
  });

  // ── confirmFinalize() success / error ─────────────────────────────────────

  it('confirmFinalize() success limpia el juego activo', (done) => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    (gameSvc.activeGame as any).set({ gameId: 99 });
    gameSvc.processAction.and.returnValue(of({} as any));
    component.confirmFinalize();
    setTimeout(() => {
      expect(component.isFinalizing()).toBeFalse();
      expect(component.showFinalizeConfirm()).toBeFalse();
      expect(gameSvc.clearActiveGame).toHaveBeenCalled();
      (gameSvc.activeGame as any).set(null);
      done();
    });
  });

  it('confirmFinalize() error setea finalizeError', (done) => {
    const gameSvc = TestBed.inject(GameService) as jasmine.SpyObj<GameService>;
    (gameSvc.activeGame as any).set({ gameId: 99 });
    gameSvc.processAction.and.returnValue(throwError(() => ({ error: { message: 'ya terminó' } })));
    component.confirmFinalize();
    setTimeout(() => {
      expect(component.isFinalizing()).toBeFalse();
      expect(component.finalizeError()).toBe('ya terminó');
      (gameSvc.activeGame as any).set(null);
      done();
    });
  });
});
