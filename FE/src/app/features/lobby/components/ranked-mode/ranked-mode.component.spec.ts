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
});
