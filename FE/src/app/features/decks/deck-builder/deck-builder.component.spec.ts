import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of } from 'rxjs';
import { Card, Deck, DeckDetailResponse } from '../../../../shared/models/card.models';
import { CardService } from '../../../../shared/services/card.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { DeckBuilderComponent } from './deck-builder.component';

describe('DeckBuilderComponent', () => {
  let fixture: ComponentFixture<DeckBuilderComponent>;
  let component: DeckBuilderComponent;
  let cardService: jasmine.SpyObj<CardService>;
  let deckService: jasmine.SpyObj<DeckService>;
  let router: jasmine.SpyObj<Router>;

  const charizard: Card = {
    id: 'xy1-11',
    name: 'Charizard-EX',
    supertype: 'Pokémon',
    subtypes: ['Basic', 'EX'],
    rarity: 'Ultra Rare',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/11.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/11_hires.png'
  };

  const fireEnergy: Card = {
    id: 'xy1-96',
    name: 'Fire Energy',
    supertype: 'Energy',
    subtypes: ['Basic'],
    rarity: 'Common',
    imageSmallUrl: 'https://images.pokemontcg.io/xy1/96.png',
    imageLargeUrl: 'https://images.pokemontcg.io/xy1/96_hires.png'
  };

  const deckResponse: DeckDetailResponse = {
    id: 7,
    name: 'Fire Blaze',
    description: 'Aggressive deck',
    cardCount: 60,
    isFavorite: false,
    isStarter: false,
    isValid: true,
    errors: [],
    cards: [
      { cardId: 'xy1-11', name: 'Charizard-EX', quantity: 4, rarity: 'Ultra Rare' },
      { cardId: 'xy1-96', name: 'Fire Energy', quantity: 56, rarity: 'Common' }
    ]
  };

  beforeEach(async () => {
    cardService = jasmine.createSpyObj<CardService>('CardService', ['getAllCards']);
    deckService = jasmine.createSpyObj<DeckService>('DeckService', [
      'getDeckById',
      'createDeck',
      'updateDeck'
    ]);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);

    cardService.getAllCards.and.returnValue(of([charizard, fireEnergy]));
    deckService.getDeckById.and.returnValue(of(deckResponse));
    deckService.updateDeck.and.returnValue(of(deckResponse as unknown as Deck));

    await TestBed.configureTestingModule({
      imports: [DeckBuilderComponent],
      providers: [
        { provide: CardService, useValue: cardService },
        { provide: DeckService, useValue: deckService },
        { provide: Router, useValue: router },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { id: '7' } } } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DeckBuilderComponent);
    component = fixture.componentInstance;
  });

  it('should hydrate selected cards from the API deck response', () => {
    // Given / When
    component.ngOnInit();

    // Then
    expect(component.deckName()).toBe('Fire Blaze');
    expect(component.deckDescription()).toBe('Aggressive deck');
    expect(component.getCardQtyInDeck('xy1-11')).toBe(4);
    expect(component.getCardQtyInDeck('xy1-96')).toBe(56);
    expect(component.totalCards()).toBe(60);
    expect(component.isValid()).toBeTrue();
  });

  it('should save a renamed loaded deck with its hydrated cards', () => {
    // Given
    component.ngOnInit();

    // When
    component.deckName.set('Renamed Fire Blaze');
    component.onSaveDeck();

    // Then
    expect(deckService.updateDeck).toHaveBeenCalledWith(7, {
      name: 'Renamed Fire Blaze',
      description: 'Aggressive deck',
      cards: [
        { cardId: 'xy1-11', quantity: 4 },
        { cardId: 'xy1-96', quantity: 56 }
      ]
    });
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks']);
  });
});
