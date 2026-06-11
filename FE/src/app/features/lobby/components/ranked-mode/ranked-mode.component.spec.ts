import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { RankedModeComponent } from './ranked-mode.component';
import { MatchmakingService } from '../../services/matchmaking.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { DeckListItem } from '../../../../shared/models/card.models';
import { provideTranslateService } from '@ngx-translate/core';

describe('RankedModeComponent', () => {
  let component: RankedModeComponent;
  let fixture: ComponentFixture<RankedModeComponent>;
  let eventsSignal: ReturnType<typeof signal<null>>;

  const deckServiceMock = {
    getMyDecks: jasmine.createSpy('getMyDecks').and.returnValue(of([])),
    toggleFavorite: jasmine.createSpy('toggleFavorite').and.returnValue(of(true)),
  };

  function buildMatchmakingMock() {
    eventsSignal = signal(null as any);
    return {
      events: eventsSignal,
      startPve: jasmine.createSpy('startPve'),
      findMatch: jasmine.createSpy('findMatch').and.returnValue(of({
        queued: true,
        position: 1,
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
    matchmakingServiceMock = buildMatchmakingMock();

    await TestBed.configureTestingModule({
      imports: [RankedModeComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: MatchmakingService, useValue: matchmakingServiceMock },
        { provide: DeckService, useValue: deckServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RankedModeComponent);
    component = fixture.componentInstance;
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
    expect(component.queuePosition()).toBe(3);
    expect(component.estimatedWait()).toBe(45);
  });

  it('should set matchFound to true when match_found event arrives', () => {
    eventsSignal.set({
      eventType: 'MATCH_FOUND',
      payload: { gameId: 99, opponent: { userId: 2, username: 'Ash', rating: 1400 } },
    } as any);
    fixture.detectChanges();
    expect(component.matchFound()).toBeTrue();
    expect(component.opponentName()).toBe('Ash');
    expect(component.opponentRank()).toBe('1400 ELO');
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
