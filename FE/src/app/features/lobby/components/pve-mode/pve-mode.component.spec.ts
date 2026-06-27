import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { signal } from '@angular/core';
import { of } from 'rxjs';
import { PvEModeComponent } from './pve-mode.component';
import { MatchmakingService } from '../../services/matchmaking.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { DeckListItem } from '../../../../shared/models/card.models';
import { provideTranslateService } from '@ngx-translate/core';

describe('PvEModeComponent', () => {
  let component: PvEModeComponent;
  let fixture: ComponentFixture<PvEModeComponent>;

  const matchmakingServiceMock = {
    events: signal(null),
    startPve: jasmine.createSpy('startPve').and.returnValue(of({ gameId: 1 })),
    findMatch: jasmine.createSpy('findMatch'),
    cancelSearch: jasmine.createSpy('cancelSearch'),
    createRoom: jasmine.createSpy('createRoom'),
    joinRoom: jasmine.createSpy('joinRoom'),
    disconnectWs: jasmine.createSpy('disconnectWs'),
  };

  const deckServiceMock = {
    getMyDecks: jasmine.createSpy('getMyDecks').and.returnValue(of([])),
    toggleFavorite: jasmine.createSpy('toggleFavorite').and.returnValue(of(true)),
  };

  beforeEach(async () => {
    matchmakingServiceMock.startPve.calls.reset();
    deckServiceMock.getMyDecks.calls.reset();
    deckServiceMock.getMyDecks.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [PvEModeComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: MatchmakingService, useValue: matchmakingServiceMock },
        { provide: DeckService, useValue: deckServiceMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(PvEModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('canPlay should be false when no deck is selected', () => {
    expect(component.selectedDeckId()).toBeNull();
    expect(component.canPlay()).toBeFalse();
  });

  it('canPlay should be true when a deck is selected and not loading', () => {
    component.selectedDeckId.set(42);
    expect(component.canPlay()).toBeTrue();
  });

  it('canPlay should be false while loading even if a deck is selected', () => {
    component.selectedDeckId.set(42);
    component.loading.set(true);
    expect(component.canPlay()).toBeFalse();
  });

  it('should auto-select first valid deck with cardCount === 60 on init', async () => {
    const validDeck: DeckListItem = { id: 7, name: 'Test Deck', cardCount: 60 } as DeckListItem;
    deckServiceMock.getMyDecks.and.returnValue(of([validDeck]));

    fixture = TestBed.createComponent(PvEModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.selectedDeckId()).toBe(7);
    expect(component.canPlay()).toBeTrue();
  });

  it('should prefer the favorite valid deck', () => {
    const firstDeck = {
      id: 7,
      name: 'First Deck',
      cardCount: 60,
      isValid: true,
      isFavorite: false,
    } as DeckListItem;
    const favoriteDeck = {
      id: 8,
      name: 'Favorite Deck',
      cardCount: 60,
      isValid: true,
      isFavorite: true,
    } as DeckListItem;
    deckServiceMock.getMyDecks.and.returnValue(of([firstDeck, favoriteDeck]));

    fixture = TestBed.createComponent(PvEModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.selectedDeckId()).toBe(8);
  });

  it('should ignore an invalid favorite and select the first valid deck', () => {
    const invalidFavorite = {
      id: 3,
      name: 'Invalid Favorite',
      cardCount: 60,
      isValid: false,
      isFavorite: true,
    } as DeckListItem;
    const validDeck = {
      id: 4,
      name: 'Valid Deck',
      cardCount: 60,
      isValid: true,
      isFavorite: false,
    } as DeckListItem;
    deckServiceMock.getMyDecks.and.returnValue(of([invalidFavorite, validDeck]));

    fixture = TestBed.createComponent(PvEModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.selectedDeckId()).toBe(4);
  });

  it('should not select a deck with cardCount !== 60', () => {
    const invalidDeck: DeckListItem = { id: 3, name: 'Short Deck', cardCount: 30 } as DeckListItem;
    deckServiceMock.getMyDecks.and.returnValue(of([invalidDeck]));

    fixture = TestBed.createComponent(PvEModeComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();

    expect(component.selectedDeckId()).toBeNull();
    expect(component.canPlay()).toBeFalse();
  });

  it('should default difficulty to EASY', () => {
    expect(component.difficulty()).toBe('EASY');
  });

  it('should expose all three difficulty levels', () => {
    expect(component.difficulties).toEqual(['EASY', 'MEDIUM', 'HARD']);
  });

  it('onPlay should not call startPve when no deck is selected', () => {
    matchmakingServiceMock.startPve.calls.reset();
    component.onPlay();
    expect(matchmakingServiceMock.startPve).not.toHaveBeenCalled();
  });

  it('onPlay should call startPve with selected deck and difficulty', () => {
    component.selectedDeckId.set(5);
    component.difficulty.set('HARD');
    matchmakingServiceMock.startPve.and.returnValue(of({ gameId: 99 }));
    component.onPlay();
    expect(matchmakingServiceMock.startPve).toHaveBeenCalledWith(5, 'HARD');
  });

  it('onBack should emit the back output', () => {
    spyOn(component.back, 'emit');
    component.onBack();
    expect(component.back.emit).toHaveBeenCalled();
  });
});
