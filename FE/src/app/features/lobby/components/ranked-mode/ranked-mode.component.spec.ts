import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Component, Input, signal } from '@angular/core';
import { of, throwError } from 'rxjs';
import { RankedModeComponent } from './ranked-mode.component';
import { FlameCanvasComponent } from './flame-canvas/flame-canvas.component';

// Stub del fondo WebGL: el real crea un THREE.WebGLRenderer que no se puede
// inicializar en Chrome headless (sin GPU) y rompía los specs. Mismo selector
// e inputs, template vacío.
@Component({ selector: 'app-flame-canvas', template: '', standalone: true })
class FlameCanvasStubComponent {
  @Input() color1: [number, number, number] = [0, 0, 0];
  @Input() color2: [number, number, number] = [0, 0, 0];
}
import { MatchmakingService } from '../../services/matchmaking.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { LeaderboardService } from '../../../../shared/services/leaderboard.service';
import { DeckListItem } from '../../../../shared/models/card.models';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthService } from '../../../auth/shared/auth.service';
import { User } from '../../../auth/shared/auth.models';
import { ProfileService } from '../../../profile/services/profile.service';
import { AudioService } from '../../../../shared/services/audio.service';

describe('RankedModeComponent', () => {
  let component: RankedModeComponent;
  let fixture: ComponentFixture<RankedModeComponent>;
  let eventsSignal: ReturnType<typeof signal<null>>;
  let router: Router;

  const deckServiceMock = {
    getMyDecks: jasmine.createSpy('getMyDecks').and.returnValue(of([])),
    toggleFavorite: jasmine.createSpy('toggleFavorite').and.returnValue(of(true)),
  };
  const currentUser: User = {
    id: 7,
    email: 'misty@codemon.test',
    username: 'Misty',
    avatarUrl: null,
    emailVerified: true,
    twoFactorEnabled: false,
    virtualCurrencyBalance: 0,
    skillRating: 1325,
    wins: 18,
    losses: 9,
    draws: 1,
    experienceTotal: 0,
    accountLevel: 1,
    league: 'SILVER',
  };
  const authServiceMock = {
    getCurrentUser: jasmine.createSpy('getCurrentUser').and.returnValue(currentUser),
    getMe: jasmine.createSpy('getMe').and.returnValue(of(currentUser)),
    setCurrentUser: jasmine.createSpy('setCurrentUser'),
  };
  const profileServiceMock = {
    getMyProfile: jasmine.createSpy('getMyProfile').and.returnValue(of({ avatarUrl: '/img/avatar.png' })),
  };
  const audioServiceMock = {
    fadeOutAndStop: jasmine.createSpy('fadeOutAndStop'),
    playSfx: jasmine.createSpy('playSfx'),
  };
  const leaderboardServiceMock = {
    getUserStats: jasmine.createSpy('getUserStats').and.returnValue(of({
      wins: 21,
      losses: 10,
      draws: 2,
      winRate: 0.6774,
      skillRating: 1410,
      rankingPoints: 1410,
      league: 'GOLD',
    })),
  };

  function buildMatchmakingMock() {
    eventsSignal = signal(null as any);
    return {
      events: eventsSignal,
      clearEvents: jasmine.createSpy('clearEvents'),
      startPve: jasmine.createSpy('startPve'),
      findMatch: jasmine.createSpy('findMatch').and.returnValue(of({
        queued: true,
        position: 1,
        secondsWaiting: 0,
        gameId: null,
        matched: false,
      })),
      getQueueStatus: jasmine.createSpy('getQueueStatus').and.returnValue(of({
        queued: false,
        position: 0,
        secondsWaiting: 0,
        gameId: null,
        matched: false,
      })),
      cancelSearch: jasmine.createSpy('cancelSearch').and.returnValue(of(void 0)),
      createRoom: jasmine.createSpy('createRoom'),
      joinRoom: jasmine.createSpy('joinRoom'),
      disconnectWs: jasmine.createSpy('disconnectWs'),
    };
  }

  let matchmakingServiceMock: ReturnType<typeof buildMatchmakingMock>;

  beforeEach(async () => {
    deckServiceMock.getMyDecks.calls.reset();
    deckServiceMock.getMyDecks.and.returnValue(of([]));
    authServiceMock.getCurrentUser.calls.reset();
    authServiceMock.getCurrentUser.and.returnValue(currentUser);
    authServiceMock.getMe.calls.reset();
    authServiceMock.setCurrentUser.calls.reset();
    profileServiceMock.getMyProfile.calls.reset();
    profileServiceMock.getMyProfile.and.returnValue(of({ avatarUrl: '/img/avatar.png' }));
    audioServiceMock.fadeOutAndStop.calls.reset();
    audioServiceMock.playSfx.calls.reset();
    leaderboardServiceMock.getUserStats.calls.reset();
    leaderboardServiceMock.getUserStats.and.returnValue(of({
      wins: 21,
      losses: 10,
      draws: 2,
      winRate: 0.6774,
      skillRating: 1410,
      rankingPoints: 1410,
      league: 'GOLD',
    }));
    matchmakingServiceMock = buildMatchmakingMock();

    await TestBed.configureTestingModule({
      imports: [RankedModeComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: MatchmakingService, useValue: matchmakingServiceMock },
        { provide: DeckService, useValue: deckServiceMock },
        { provide: AuthService, useValue: authServiceMock },
        { provide: LeaderboardService, useValue: leaderboardServiceMock },
        { provide: ProfileService, useValue: profileServiceMock },
        { provide: AudioService, useValue: audioServiceMock },
      ],
    })
      .overrideComponent(RankedModeComponent, {
        remove: { imports: [FlameCanvasComponent] },
        add: { imports: [FlameCanvasStubComponent] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    router = TestBed.inject(Router);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('isSearching should start as false', () => {
    expect(component.isSearching()).toBeFalse();
  });

  it('matchFound should start as false', () => {
    expect(component.matchFound()).toBeFalse();
  });

  it('should display the authenticated player real ranked stats', () => {
    expect(leaderboardServiceMock.getUserStats).toHaveBeenCalledWith(7);
    expect(component.currentRank()).toBe('Gold');
    expect(component.currentRankImage()).toBe('/ranks/gold-rank.png');
    expect(component.wins()).toBe(21);
    expect(component.losses()).toBe(10);
    expect(component.points()).toBe(1410);
    expect(component.isStatsLoading()).toBeFalse();
  });

  it('should keep rank points but not show global W/L when ranked stats cannot be refreshed', () => {
    leaderboardServiceMock.getUserStats.and.returnValue(
      throwError(() => new Error('stats unavailable')),
    );

    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.currentRank()).toBe('Silver');
    expect(component.currentRankImage()).toBe('/ranks/silver-rank.png');
    expect(component.wins()).toBeNull();
    expect(component.losses()).toBeNull();
    expect(component.points()).toBe(1325);
    expect(component.statsError()).toBe('RANKED.STATS_ERROR');
    expect(component.isStatsLoading()).toBeFalse();
  });

  it('onFindMatch should not call findMatch when no deck is selected', () => {
    component.onFindMatch();
    expect(matchmakingServiceMock.findMatch).not.toHaveBeenCalled();
  });

  it('onFindMatch should set isSearching to true after successful subscribe', () => {
    component.selectedDeckId.set(10);
    component.onFindMatch();
    expect(matchmakingServiceMock.findMatch).toHaveBeenCalledWith(10);
    expect(component.isSearching()).toBeTrue();
  });

  it('should recover a found match by polling queue status while searching', fakeAsync(() => {
    spyOn(router, 'navigate').and.resolveTo(true);
    matchmakingServiceMock.getQueueStatus.and.returnValue(of({
      queued: false,
      position: 0,
      secondsWaiting: 0,
      gameId: 77,
      matched: true,
      opponentUsername: 'Brock',
      opponentRating: 1450,
      opponentLeague: 'DIAMOND',
    }));

    component.selectedDeckId.set(10);
    component.onFindMatch();
    tick(3000);

    expect(component.matchFound()).toBeTrue();
    expect(component.isSearching()).toBeFalse();
    expect(component.opponentName()).toBe('Brock');
    expect(component.opponentRank()).toBe('1450 ELO');
    expect(component.opponentRankName()).toBe('Diamond');
    expect(component.opponentRankImage()).toBe('/ranks/diamond-rank.png');

    tick(10_000);
  }));

  it('onCancelSearch should set isSearching to false', () => {
    component.isSearching.set(true);
    component.onCancelSearch();
    expect(matchmakingServiceMock.cancelSearch).toHaveBeenCalled();
    expect(component.isSearching()).toBeFalse();
  });

  it('onBack should emit back when not searching', () => {
    spyOn(component.back, 'emit');
    component.onBack();
    expect(component.back.emit).toHaveBeenCalled();
    expect(matchmakingServiceMock.cancelSearch).not.toHaveBeenCalled();
  });

  it('onBack should cancel search and emit back when isSearching is true', () => {
    spyOn(component.back, 'emit');
    component.selectedDeckId.set(10);
    component.isSearching.set(true);
    component.onBack();
    expect(matchmakingServiceMock.cancelSearch).toHaveBeenCalled();
    expect(component.back.emit).toHaveBeenCalled();
  });

  it('should update queuePosition when queue_position_update event arrives', () => {
    eventsSignal.set({
      eventType: 'QUEUE_POSITION_UPDATE',
      payload: { position: 3, estimatedWaitTime: 45 },
    } as any);
    fixture.detectChanges();
    expect(component.isSearching()).toBeTrue();
    expect(component.queuePosition()).toBe(3);
    expect(component.estimatedWait()).toBe(45);
  });

  it('should restore searching state when queue status says user is queued', () => {
    matchmakingServiceMock.getQueueStatus.and.returnValue(of({
      queued: true,
      position: 2,
      secondsWaiting: 18,
      gameId: null,
      matched: false,
    }));

    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.isSearching()).toBeTrue();
    expect(component.queuePosition()).toBe(2);
    expect(component.estimatedWait()).toBe(18);
  });

  it('should set matchFound to true when match_found event arrives', () => {
    eventsSignal.set({
      eventType: 'MATCH_FOUND',
      payload: { gameId: 99, opponent: { userId: 2, username: 'Ash', rating: 1250, league: 'GOLD' } },
    } as any);
    fixture.detectChanges();
    expect(component.matchFound()).toBeTrue();
    expect(component.opponentName()).toBe('Ash');
    expect(component.opponentRank()).toBe('1250 ELO');
    expect(component.opponentRankName()).toBe('Gold');
    expect(component.opponentRankImage()).toBe('/ranks/gold-rank.png');
  });

  it('should not infer opponent rank when match_found event has no league', () => {
    eventsSignal.set({
      eventType: 'MATCH_FOUND',
      payload: { gameId: 99, opponent: { userId: 2, username: 'Ash', rating: 1000 } },
    } as any);
    fixture.detectChanges();
    expect(component.matchFound()).toBeTrue();
    expect(component.opponentRank()).toBe('1000 ELO');
    expect(component.opponentRankName()).toBeNull();
    expect(component.opponentRankImage()).toBeNull();
  });

  it('should auto-select first valid deck with cardCount === 60', async () => {
    const validDeck: DeckListItem = { id: 11, name: 'Full Deck', cardCount: 60 } as DeckListItem;
    deckServiceMock.getMyDecks.and.returnValue(of([validDeck]));

    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.selectedDeckId()).toBe(11);
  });

  it('should not auto-select a deck with cardCount !== 60', () => {
    expect(component.selectedDeckId()).toBeNull();
  });

  it('onFindMatch when no selectedDeckId does nothing', () => {
    component.selectedDeckId.set(null);
    component.onFindMatch();
    expect(matchmakingServiceMock.findMatch).not.toHaveBeenCalled();
  });

  it('MATCH_FOUND event with opponentUsername set', () => {
    eventsSignal.set({
      eventType: 'MATCH_FOUND',
      payload: { gameId: 10, opponent: { userId: 5, username: 'Misty', rating: 1200 } },
    } as any);
    fixture.detectChanges();
    expect(component.opponentName()).toBe('Misty');
  });

  it('ignore unknown matchmaking event', () => {
    const before = component.queuePosition();
    eventsSignal.set({
      eventType: 'UNKNOWN_EVENT',
      payload: {},
    } as any);
    fixture.detectChanges();
    expect(component.queuePosition()).toBe(before);
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('loadAvatar sets currentAvatarUrl when profile has avatarUrl', () => {
    profileServiceMock.getMyProfile.and.returnValue(of({ avatarUrl: '/img/trainer.png' }));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.currentAvatarUrl()).toBe('/img/trainer.png');
  });

  it('loadAvatar does nothing when profile has no avatarUrl', () => {
    profileServiceMock.getMyProfile.and.returnValue(of({ avatarUrl: null }));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.currentAvatarUrl()).toBeNull();
  });

  it('loadAvatar handles error gracefully', () => {
    profileServiceMock.getMyProfile.and.returnValue(throwError(() => new Error('network')));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    expect(() => fixture.detectChanges()).not.toThrow();
  });

  it('loadPlayerStats uses getMe when no cached user', () => {
    authServiceMock.getCurrentUser.and.returnValue(null);
    authServiceMock.getMe.and.returnValue(of(currentUser));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(authServiceMock.getMe).toHaveBeenCalled();
    expect(authServiceMock.setCurrentUser).toHaveBeenCalledWith(currentUser);
  });

  it('QUEUE_TIMEOUT event stops search and sets error', () => {
    eventsSignal.set({ eventType: 'QUEUE_TIMEOUT', payload: {} } as any);
    fixture.detectChanges();
    expect(component.isSearching()).toBeFalse();
    expect(component.error()).not.toBeNull();
  });

  it('QUEUE_POSITION_UPDATE event ignored when matchFound is already true', () => {
    component.matchFound.set(true);
    eventsSignal.set({
      eventType: 'QUEUE_POSITION_UPDATE',
      payload: { position: 5, estimatedWaitTime: 60 },
    } as any);
    fixture.detectChanges();
    expect(component.queuePosition()).toBe(0); // unchanged
  });

  it('onFindMatch does nothing when isFindingMatch is true', () => {
    component.selectedDeckId.set(10);
    component.isFindingMatch.set(true);
    component.onFindMatch();
    expect(matchmakingServiceMock.findMatch).not.toHaveBeenCalled();
  });

  it('onFindMatch does nothing when already isSearching', () => {
    component.selectedDeckId.set(10);
    component.isSearching.set(true);
    component.onFindMatch();
    expect(matchmakingServiceMock.findMatch).not.toHaveBeenCalled();
  });

  it('onFindMatch handles error from findMatch', () => {
    component.selectedDeckId.set(10);
    matchmakingServiceMock.findMatch.and.returnValue(throwError(() => ({ error: { message: 'Queue full' } })));
    component.onFindMatch();
    expect(component.isFindingMatch()).toBeFalse();
    expect(component.error()).toBe('Queue full');
  });

  it('onFindMatch calls isSearching false when status is not queued and not matched', () => {
    component.selectedDeckId.set(10);
    matchmakingServiceMock.findMatch.and.returnValue(of({
      queued: false, position: 0, secondsWaiting: 0, gameId: null, matched: false,
    }));
    component.onFindMatch();
    expect(component.isSearching()).toBeFalse();
  });

  it('onFindMatch immediately resolves when status is matched', fakeAsync(() => {
    spyOn(router, 'navigate').and.resolveTo(true);
    component.selectedDeckId.set(10);
    matchmakingServiceMock.findMatch.and.returnValue(of({
      queued: false, position: 0, secondsWaiting: 0,
      gameId: 55, matched: true, opponentUsername: 'Brock', opponentRating: 1600,
    }));
    component.onFindMatch();
    tick(10_000);
    expect(component.matchFound()).toBeTrue();
    expect(component.opponentName()).toBe('Brock');
  }));

  it('onFavoriteChanged updates deck favorite state', () => {
    component.decks.set([
      { id: 1, name: 'Deck A', cardCount: 60, isFavorite: false } as DeckListItem,
      { id: 2, name: 'Deck B', cardCount: 60, isFavorite: true } as DeckListItem,
    ]);
    deckServiceMock.toggleFavorite.and.returnValue(of(true));
    component.onFavoriteChanged(1);
    const decks = component.decks();
    expect(decks.find(d => d.id === 1)?.isFavorite).toBeTrue();
    expect(decks.find(d => d.id === 2)?.isFavorite).toBeFalse();
  });

  it('onFavoriteChanged handles error', () => {
    deckServiceMock.toggleFavorite.and.returnValue(throwError(() => new Error('fail')));
    component.onFavoriteChanged(1);
    expect(component.error()).toBe('Could not update favorite deck.');
  });

  it('onDeckSelected updates selectedDeckId', () => {
    component.onDeckSelected(42);
    expect(component.selectedDeckId()).toBe(42);
  });

  it('getInitialDeckId prefers isFavorite deck', () => {
    const decks: DeckListItem[] = [
      { id: 1, name: 'A', cardCount: 60, isFavorite: false, isValid: true } as DeckListItem,
      { id: 2, name: 'B', cardCount: 60, isFavorite: true, isValid: true } as DeckListItem,
    ];
    deckServiceMock.getMyDecks.and.returnValue(of(decks));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.selectedDeckId()).toBe(2);
  });

  it('getInitialDeckId falls back to first valid deck when no favorite', () => {
    const decks: DeckListItem[] = [
      { id: 3, name: 'C', cardCount: 60, isFavorite: false, isValid: true } as DeckListItem,
    ];
    deckServiceMock.getMyDecks.and.returnValue(of(decks));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.selectedDeckId()).toBe(3);
  });

  it('getInitialDeckId returns null when no valid decks', () => {
    deckServiceMock.getMyDecks.and.returnValue(of([
      { id: 4, name: 'D', cardCount: 20, isFavorite: false, isValid: false } as DeckListItem,
    ]));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.selectedDeckId()).toBeNull();
  });

  it('deckService error sets error signal', () => {
    deckServiceMock.getMyDecks.and.returnValue(throwError(() => new Error('load fail')));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    expect(component.error()).toBe('Could not load decks.');
  });

  it('recoverQueueStatus handles getQueueStatus error', () => {
    matchmakingServiceMock.getQueueStatus.and.returnValue(throwError(() => new Error('ws down')));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    expect(() => fixture.detectChanges()).not.toThrow();
  });

  it('recoverQueueStatus recovers matched game', fakeAsync(() => {
    spyOn(router, 'navigate').and.resolveTo(true);
    matchmakingServiceMock.getQueueStatus.and.returnValue(of({
      queued: false, matched: true, gameId: 77,
      opponentUsername: 'Rival', opponentRating: 1500,
      position: 0, secondsWaiting: 0,
    }));
    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    tick(10_000);
    expect(component.matchFound()).toBeTrue();
  }));

  it('applyMatchFound sets opponentRank to null when rating is 0', () => {
    (component as any).applyMatchFound(1, 'Anon', 0);
    expect(component.opponentRank()).toBeNull();
    expect(component.opponentRatingValue()).toBeNull();
  });

  it('countdownDisplay formats mm:ss correctly', () => {
    component.countdown.set(65);
    expect(component.countdownDisplay()).toBe('01:05');
  });

  it('currentDeckName returns deck name for selected deck', () => {
    component.decks.set([{ id: 5, name: 'My Deck', cardCount: 60 } as DeckListItem]);
    component.selectedDeckId.set(5);
    expect(component.currentDeckName()).toBe('My Deck');
  });

  it('currentDeckName returns — when no deck selected', () => {
    component.selectedDeckId.set(null);
    expect(component.currentDeckName()).toBe('—');
  });

  it('currentDeckPreview returns null when no deck selected', () => {
    component.selectedDeckId.set(null);
    expect(component.currentDeckPreview()).toBeNull();
  });

  it('showGuide output is declared', () => {
    expect(component.showGuide).toBeDefined();
  });

  it('startQueueStatusPolling does not create duplicate subscription', fakeAsync(() => {
    component.isSearching.set(true);
    matchmakingServiceMock.getQueueStatus.and.returnValue(of({
      queued: true, position: 1, secondsWaiting: 5, gameId: null, matched: false,
    }));
    (component as any).startQueueStatusPolling();
    (component as any).startQueueStatusPolling(); // second call is no-op
    tick(6000);
    expect(component.queuePosition()).toBe(1);
    (component as any).stopQueueStatusPolling();
  }));

  it('startQueueStatusPolling stops when no longer searching', fakeAsync(() => {
    component.isSearching.set(false);
    matchmakingServiceMock.getQueueStatus.and.returnValue(of({
      queued: false, position: 0, secondsWaiting: 0, gameId: null, matched: false,
    }));
    (component as any).startQueueStatusPolling();
    tick(3000);
    (component as any).stopQueueStatusPolling();
  }));

  // ── ratingToLeague branches ──────────────────────────────────────────────

  it('ratingToLeague returns IRIDESCENT for 3000+', () => {
    expect((component as any).ratingToLeague(3000)).toBe('IRIDESCENT');
  });

  it('ratingToLeague returns CRIMSON for 2500+', () => {
    expect((component as any).ratingToLeague(2500)).toBe('CRIMSON');
  });

  it('ratingToLeague returns DIAMOND for 2000+', () => {
    expect((component as any).ratingToLeague(2000)).toBe('DIAMOND');
  });

  it('ratingToLeague returns GOLD for 1500+', () => {
    expect((component as any).ratingToLeague(1500)).toBe('GOLD');
  });

  it('ratingToLeague returns SILVER for 1000+', () => {
    expect((component as any).ratingToLeague(1000)).toBe('SILVER');
  });

  it('ratingToLeague returns BRONZE for below 1000', () => {
    expect((component as any).ratingToLeague(999)).toBe('BRONZE');
  });

  it('formatLeague returns dash when no league', () => {
    expect((component as any).formatLeague(undefined)).toBe('—');
  });

  it('formatLeague capitalizes league name', () => {
    expect((component as any).formatLeague('GOLD')).toBe('Gold');
  });

  it('leagueImage returns null when no league', () => {
    expect((component as any).leagueImage(undefined)).toBeNull();
  });

  it('leagueImage returns image path when league given', () => {
    expect((component as any).leagueImage('GOLD')).toContain('gold-rank.png');
  });
});
