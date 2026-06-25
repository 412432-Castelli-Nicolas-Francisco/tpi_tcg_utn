import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeckListComponent } from './deck-list.component';
import { DeckService } from '../../../shared/services/deck.service';
import { DeckDraftService } from '../../../shared/services/deck-draft.service';
import { AudioService } from '../../../shared/services/audio.service';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { DeckListItem } from '../../../shared/models/card.models';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

function makeDeck(overrides: Partial<DeckListItem> = {}): DeckListItem {
  return {
    id: 1,
    name: 'My Deck',
    isValid: true,
    isStarter: false,
    isFavorite: false,
    cardCount: 20,
    ...overrides,
  } as unknown as DeckListItem;
}

describe('DeckListComponent', () => {
  let fixture: ComponentFixture<DeckListComponent>;
  let component: DeckListComponent;
  let deckSpy: jasmine.SpyObj<DeckService>;

  beforeEach(async () => {
    deckSpy = jasmine.createSpyObj('DeckService', ['getMyDecks', 'deleteDeck', 'toggleFavorite']);
    deckSpy.getMyDecks.and.returnValue(of([
      makeDeck({ id: 1, name: 'Starter', isStarter: true }),
      makeDeck({ id: 2, name: 'Custom', isStarter: false, isFavorite: true }),
      makeDeck({ id: 3, name: 'Invalid', isValid: false }),
    ]));

    const draftSpy = jasmine.createSpyObj('DeckDraftService', ['hasDraft', 'clearDraft']);
    draftSpy.hasDraft.and.returnValue(false);

    const audioSpy = jasmine.createSpyObj('AudioService', ['playSfx', 'playSfxExclusive']);

    await TestBed.configureTestingModule({
      imports: [DeckListComponent],
      providers: [
        provideRouter([]),
        provideTranslateService(),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: DeckService, useValue: deckSpy },
        { provide: DeckDraftService, useValue: draftSpy },
        { provide: AudioService, useValue: audioSpy },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DeckListComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('validDeckCount() counts valid decks', () => {
    expect(component.validDeckCount()).toBe(2);
  });

  it('starterDeckCount() counts starter decks', () => {
    expect(component.starterDeckCount()).toBe(1);
  });

  it('customDeckCount() counts non-starter decks', () => {
    expect(component.customDeckCount()).toBe(2);
  });

  it('favoriteDeckCount() counts favorite decks', () => {
    expect(component.favoriteDeckCount()).toBe(1);
  });

  it('filteredDecks() shows all by default', () => {
    expect(component.filteredDecks().length).toBe(3);
  });

  it('setFilter("starter") shows only starter decks', () => {
    component.setFilter('starter');
    expect(component.filteredDecks().every((d: DeckListItem) => d.isStarter)).toBe(true);
  });

  it('setFilter("favorite") shows only favorites', () => {
    component.setFilter('favorite');
    expect(component.filteredDecks().every((d: DeckListItem) => d.isFavorite)).toBe(true);
  });

  it('setFilter("custom") shows only non-starter decks', () => {
    component.setFilter('custom');
    expect(component.filteredDecks().every((d: DeckListItem) => !d.isStarter)).toBe(true);
  });

  it('searchTerm filters by name', () => {
    component.searchTerm.set('start');
    expect(component.filteredDecks().length).toBe(1);
    expect(component.filteredDecks()[0].name).toBe('Starter');
  });

  it('onSearchInput() updates searchTerm', () => {
    const event = { target: { value: 'Custom' } } as unknown as Event;
    component.onSearchInput(event);
    expect(component.searchTerm()).toBe('Custom');
  });

  it('setFilter("all") resets to show all decks', () => {
    component.setFilter('starter');
    component.setFilter('all');
    expect(component.filteredDecks().length).toBe(3);
  });

  it('activeFilter starts as "all"', () => {
    expect(component.activeFilter()).toBe('all');
  });

  it('pendingDeleteDeck starts null', () => {
    expect(component.pendingDeleteDeck()).toBeNull();
  });

  it('onDeleteDeck() sets pendingDeleteDeck', () => {
    const deck = makeDeck({ id: 10, name: 'ToDelete' });
    component.onDeleteDeck(deck);
    expect(component.pendingDeleteDeck()).toEqual(deck);
  });

  it('onCancelDelete() clears pendingDeleteDeck', () => {
    component.onDeleteDeck(makeDeck({ id: 10 }));
    component.onCancelDelete();
    expect(component.pendingDeleteDeck()).toBeNull();
  });

  it('onConfirmDelete() calls deleteDeck', () => {
    deckSpy.deleteDeck.and.returnValue(of(undefined));
    const deck = makeDeck({ id: 1 });
    component.onDeleteDeck(deck);
    component.onConfirmDelete();
    expect(deckSpy.deleteDeck).toHaveBeenCalledWith(1);
  });
});
