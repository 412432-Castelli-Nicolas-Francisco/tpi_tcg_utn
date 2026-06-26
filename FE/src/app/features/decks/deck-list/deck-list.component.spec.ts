import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeckListComponent } from './deck-list.component';
import { DeckService } from '../../../shared/services/deck.service';
import { DeckDraftService } from '../../../shared/services/deck-draft.service';
import { AudioService } from '../../../shared/services/audio.service';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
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

    const draftSpy = jasmine.createSpyObj('DeckDraftService', ['hasDraft', 'clearDraft', 'has', 'clear']);
    draftSpy.hasDraft.and.returnValue(false);
    draftSpy.has.and.returnValue(false);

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

  // ── filteredDecks — ramas ─────────────────────────────────────────────────

  it('filteredDecks filter favorite', () => {
    component.setFilter('favorite');
    const items = component.filteredDecks();
    expect(items.every(d => d.isFavorite)).toBeTrue();
  });

  it('filteredDecks filter custom excludes starters', () => {
    component.setFilter('custom');
    expect(component.filteredDecks().every(d => !d.isStarter)).toBeTrue();
  });

  it('filteredDecks searchTerm filters by name', () => {
    const ev = { target: { value: 'Custom' } } as unknown as Event;
    component.onSearchInput(ev);
    const items = component.filteredDecks();
    expect(items.every(d => d.name.toLowerCase().includes('custom'))).toBeTrue();
  });

  it('filteredDecks searchTerm no match returns empty', () => {
    const ev = { target: { value: 'zzznomatch' } } as unknown as Event;
    component.onSearchInput(ev);
    expect(component.filteredDecks().length).toBe(0);
  });

  // ── getDeckStatusKey ───────────────────────────────────────────────────────

  it('getDeckStatusKey valid deck returns READY', () => {
    expect(component.getDeckStatusKey(makeDeck({ isValid: true }))).toContain('READY');
  });

  it('getDeckStatusKey invalid 60 cards returns INVALID', () => {
    expect(component.getDeckStatusKey(makeDeck({ isValid: false, cardCount: 60 }))).toContain('INVALID');
  });

  it('getDeckStatusKey incomplete returns INCOMPLETE', () => {
    expect(component.getDeckStatusKey(makeDeck({ isValid: false, cardCount: 30 }))).toContain('INCOMPLETE');
  });

  // ── getDeckIssue ───────────────────────────────────────────────────────────

  it('getDeckIssue DECK_SIZE_INVALID', () => {
    const deck = makeDeck({ errors: ['DECK_SIZE_INVALID: wrong size'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue NO_BASIC_POKEMON', () => {
    const deck = makeDeck({ errors: ['NO_BASIC_POKEMON'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue TOO_MANY_COPIES with match', () => {
    const deck = makeDeck({ errors: ['TOO_MANY_COPIES: card "Pikachu"'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue TOO_MANY_COPIES without match', () => {
    const deck = makeDeck({ errors: ['TOO_MANY_COPIES: no name'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue TOO_MANY_ACE_SPEC', () => {
    const deck = makeDeck({ errors: ['TOO_MANY_ACE_SPEC'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue TOO_MANY_SPECIAL_ENERGIES', () => {
    const deck = makeDeck({ errors: ['TOO_MANY_SPECIAL_ENERGIES'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue generic fallback', () => {
    const deck = makeDeck({ errors: ['UNKNOWN_ERROR'] } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  it('getDeckIssue no errors array', () => {
    const deck = makeDeck({ errors: undefined } as any);
    expect(typeof component.getDeckIssue(deck as any)).toBe('string');
  });

  // ── onConfirmDelete edge cases ────────────────────────────────────────────

  it('onConfirmDelete() does nothing when pendingDeleteDeck is null', () => {
    component.onConfirmDelete();
    expect(deckSpy.deleteDeck).not.toHaveBeenCalled();
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('onCreateDeck() navigates when no draft', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.onCreateDeck();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks/builder']);
  });

  it('onCreateDeck() shows draft modal when draft exists', () => {
    const draftSvc = TestBed.inject(DeckDraftService) as jasmine.SpyObj<DeckDraftService>;
    (draftSvc.has as jasmine.Spy).and.returnValue(true);
    component.onCreateDeck();
    expect(component.showDraftModal()).toBeTrue();
  });

  it('onResumeDraft() navigates to builder', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.showDraftModal.set(true);
    component.onResumeDraft();
    expect(component.showDraftModal()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks/builder']);
  });

  it('onDiscardDraft() clears draft and navigates', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.showDraftModal.set(true);
    component.onDiscardDraft();
    expect(component.showDraftModal()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks/builder']);
  });

  it('onEditDeck() does nothing for starter deck', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    component.onEditDeck(makeDeck({ isStarter: true }));
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('onEditDeck() navigates to builder for non-starter', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.onEditDeck(makeDeck({ id: 5, isStarter: false }));
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks/builder', 5]);
  });

  it('onViewDeck() navigates with readonly query param', () => {
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));
    component.onViewDeck(makeDeck({ id: 3 }));
    expect(router.navigate).toHaveBeenCalledWith(
      ['/launcher/decks/builder', 3],
      { queryParams: { readonly: 'true' } },
    );
  });

  it('onOpenDeck() calls onViewDeck for starter deck', () => {
    spyOn(component, 'onViewDeck');
    component.onOpenDeck(makeDeck({ isStarter: true }));
    expect(component.onViewDeck).toHaveBeenCalled();
  });

  it('onOpenDeck() calls onEditDeck for non-starter deck', () => {
    spyOn(component, 'onEditDeck');
    component.onOpenDeck(makeDeck({ isStarter: false }));
    expect(component.onEditDeck).toHaveBeenCalled();
  });

  it('onDeleteDeck() does nothing for starter deck', () => {
    const audioSvc = TestBed.inject(AudioService) as jasmine.SpyObj<AudioService>;
    audioSvc.playSfx.calls.reset();
    component.onDeleteDeck(makeDeck({ isStarter: true }));
    expect(audioSvc.playSfx).not.toHaveBeenCalled();
  });

  it('onToggleFavorite() updates deck favorite state', () => {
    deckSpy.toggleFavorite.and.returnValue(of(true));
    component.decks.set([makeDeck({ id: 10, isFavorite: false })]);
    const event = { stopPropagation: () => {} } as Event;
    component.onToggleFavorite(component.decks()[0], event);
    expect(component.decks()[0].isFavorite).toBeTrue();
  });
});
