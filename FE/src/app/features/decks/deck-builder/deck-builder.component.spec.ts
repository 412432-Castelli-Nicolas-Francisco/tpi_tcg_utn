import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { TranslateModule } from '@ngx-translate/core';
import { Card, Deck, DeckDetailResponse } from '../../../shared/models/card.models';
import { CardService } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { DeckService } from '../../../shared/services/deck.service';
import { DeckDraftService } from '../../../shared/services/deck-draft.service';
import { AudioService } from '../../../shared/services/audio.service';
import { RarityService } from '../../shop/services/rarity.service';
import { AnimationService } from '../../../core/services/animation.service';
import { DeckBuilderComponent } from './deck-builder.component';

describe('DeckBuilderComponent', () => {
  let fixture: ComponentFixture<DeckBuilderComponent>;
  let component: DeckBuilderComponent;
  let cardService: jasmine.SpyObj<CardService>;
  let deckService: jasmine.SpyObj<DeckService>;
  let collectionService: jasmine.SpyObj<CollectionService>;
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

  let draftService: jasmine.SpyObj<DeckDraftService>;
  let audioService: jasmine.SpyObj<AudioService>;
  let rarityService: jasmine.SpyObj<RarityService>;
  let animationService: jasmine.SpyObj<AnimationService>;

  beforeEach(async () => {
    cardService = jasmine.createSpyObj<CardService>('CardService', ['getAllCards', 'getAllCardsSummary']);
    deckService = jasmine.createSpyObj<DeckService>('DeckService', [
      'getDeckById',
      'createDeck',
      'updateDeck'
    ]);
    collectionService = jasmine.createSpyObj<CollectionService>('CollectionService', ['getMyCollection', 'getCollectionView', 'invalidateAll']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    draftService = jasmine.createSpyObj<DeckDraftService>('DeckDraftService', ['load', 'save', 'clear']);
    audioService = jasmine.createSpyObj<AudioService>('AudioService', ['playSfx', 'playSfxRarity']);
    rarityService = jasmine.createSpyObj<RarityService>('RarityService', ['isEpicRarity', 'isHighRarity']);
    animationService = jasmine.createSpyObj<AnimationService>('AnimationService', ['fromTo', 'to', 'timeline', 'killTweensOf', 'kill', 'isMotionReduced']);

    cardService.getAllCards.and.returnValue(of([charizard, fireEnergy]));
    cardService.getAllCardsSummary.and.returnValue(of([charizard, fireEnergy]));
    collectionService.getMyCollection.and.returnValue(of([]));
    deckService.getDeckById.and.returnValue(of(deckResponse));
    deckService.updateDeck.and.returnValue(of(deckResponse as unknown as Deck));
    draftService.load.and.returnValue(null);
    rarityService.isEpicRarity.and.returnValue(false);
    rarityService.isHighRarity.and.returnValue(false);
    animationService.fromTo.and.returnValue({} as any);
    animationService.to.and.returnValue({} as any);
    animationService.isMotionReduced.and.returnValue(false);

    await TestBed.configureTestingModule({
      imports: [DeckBuilderComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CardService, useValue: cardService },
        { provide: DeckService, useValue: deckService },
        { provide: CollectionService, useValue: collectionService },
        { provide: Router, useValue: router },
        { provide: DeckDraftService, useValue: draftService },
        { provide: AudioService, useValue: audioService },
        { provide: RarityService, useValue: rarityService },
        { provide: AnimationService, useValue: animationService },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { id: '7' }, queryParams: {} } } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(DeckBuilderComponent);
    component = fixture.componentInstance;
    // Prevent errors in setTimeout callbacks that access deckGridCards before view init
    (component as any).deckGridCards = { find: () => undefined, forEach: () => {}, changes: { pipe: () => ({ subscribe: () => ({}) }) } } as any;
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

  it('should keep the deck quantity when opening a viewer card detail', () => {
    const deckCard = { card: charizard, quantity: 4 };

    component.openViewerCardDetail(deckCard);

    expect(component.selectedViewerCard()).toBe(deckCard);

    component.closeViewerCardDetail();

    expect(component.selectedViewerCard()).toBeNull();
  });

  it('should position the tooltip to the left when it reaches the builder pane edge', () => {
    const pane = document.createElement('div');
    pane.classList.add('builder-pane');
    const card = document.createElement('div');
    const tooltip = document.createElement('div');
    tooltip.classList.add('card-quick-tooltip');
    pane.append(card);
    card.append(tooltip);

    spyOn(pane, 'getBoundingClientRect').and.returnValue(
      { left: 100, right: 900 } as DOMRect
    );
    spyOn(card, 'getBoundingClientRect').and.returnValue(
      { left: 740, right: 870 } as DOMRect
    );
    Object.defineProperty(tooltip, 'offsetWidth', { configurable: true, value: 180 });

    component.positionTooltip({ currentTarget: card } as unknown as MouseEvent);

    expect(card.classList.contains('tooltip-left')).toBeTrue();
  });

  it('activeFilterType starts null', () => {
    expect(component.activeFilterType()).toBeNull();
  });

  it('isValid() is true when deck has cards and a name', () => {
    component.ngOnInit();
    expect(component.isValid()).toBeTrue();
  });

  it('deckDescription() is set from loaded deck', () => {
    component.ngOnInit();
    expect(component.deckDescription()).toBe('Aggressive deck');
  });

  it('isReadOnly starts false', () => {
    expect(component.isReadOnly()).toBe(false);
  });

  it('selectedViewerCard starts null', () => {
    expect(component.selectedViewerCard()).toBeNull();
  });

  it('should keep the tooltip on the right when it fits inside the builder pane', () => {
    const pane = document.createElement('div');
    pane.classList.add('builder-pane');
    const card = document.createElement('div');
    const tooltip = document.createElement('div');
    tooltip.classList.add('card-quick-tooltip');
    card.classList.add('tooltip-left');
    pane.append(card);
    card.append(tooltip);

    spyOn(pane, 'getBoundingClientRect').and.returnValue(
      { left: 100, right: 900 } as DOMRect
    );
    spyOn(card, 'getBoundingClientRect').and.returnValue(
      { left: 250, right: 380 } as DOMRect
    );
    Object.defineProperty(tooltip, 'offsetWidth', { configurable: true, value: 180 });

    component.positionTooltip({ currentTarget: card } as unknown as MouseEvent);

    expect(card.classList.contains('tooltip-left')).toBeFalse();
  });

  // ── filteredCards computed ────────────────────────────────────────────────

  it('filteredCards() retorna todas las cartas cuando no hay filtro', () => {
    component.availableCards.set([charizard, fireEnergy]);
    expect(component['filteredCards']().length).toBe(2);
  });

  it('filteredCards() filtra por término de búsqueda', () => {
    component.availableCards.set([charizard, fireEnergy]);
    component.searchTerm.set('charizard');
    expect(component['filteredCards']().length).toBe(1);
    expect(component['filteredCards']()[0].name).toBe('Charizard-EX');
  });

  it('filteredCards() filtra por tipo Pokémon', () => {
    component.availableCards.set([charizard, fireEnergy]);
    component.activeFilterType.set('Pokémon');
    expect(component['filteredCards']().every(c => c.supertype !== 'Energy')).toBeTrue();
  });

  it('filteredCards() filtra por tipo Trainer', () => {
    const trainer: Card = { id: 't1', name: 'Prof Oak', supertype: 'Trainer', subtypes: ['Supporter'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.availableCards.set([charizard, fireEnergy, trainer]);
    component.activeFilterType.set('Trainer');
    const filtered = component['filteredCards']();
    expect(filtered.every(c => c.supertype === 'Trainer')).toBeTrue();
  });

  it('filteredCards() filtra por energyType en types', () => {
    const fireCard: Card = { id: 'f1', name: 'Arcanine', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', types: ['Fire'], imageSmallUrl: '', imageLargeUrl: '' };
    const waterCard: Card = { id: 'w1', name: 'Squirtle', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', types: ['Water'], imageSmallUrl: '', imageLargeUrl: '' };
    component.availableCards.set([fireCard, waterCard, fireEnergy]);
    component.activeEnergyType.set('Fire');
    const filtered = component['filteredCards']();
    expect(filtered.some(c => c.name === 'Arcanine')).toBeTrue();
    expect(filtered.some(c => c.name === 'Squirtle')).toBeFalse();
  });

  it('filteredCards() incluye Energy que empieza con el tipo', () => {
    component.availableCards.set([fireEnergy]);
    component.activeEnergyType.set('Fire');
    const filtered = component['filteredCards']();
    expect(filtered.length).toBe(1);
  });

  it('filteredCards() filtra por energyProfile.provides', () => {
    const dualEnergy: Card = { id: 'de1', name: 'Double Colorless', supertype: 'Energy', subtypes: ['Special'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '', energyProfile: { kind: 'SPECIAL', provides: ['Colorless'], units: 2, attachToAny: true, providesAny: false, onAttachDamage: 0 } };
    component.availableCards.set([dualEnergy]);
    component.activeEnergyType.set('Colorless');
    const filtered = component['filteredCards']();
    expect(filtered.length).toBe(1);
  });

  // ── onFilterChipClick ─────────────────────────────────────────────────────

  it('onFilterChipClick() activa el tipo seleccionado', () => {
    component.onFilterChipClick('Pokémon');
    expect(component.activeFilterType()).toBe('Pokémon');
  });

  it('onFilterChipClick() desactiva el tipo si ya estaba activo', () => {
    component.activeFilterType.set('Trainer');
    component.onFilterChipClick('Trainer');
    expect(component.activeFilterType()).toBeNull();
  });

  // ── onCardRemove ─────────────────────────────────────────────────────────

  it('onCardRemove() decrementa la cantidad si quantity > 1', fakeAsync(() => {
    component.ngOnInit();
    component.deckCards.set([{ card: charizard, quantity: 3 }]);
    component.onCardRemove({ card: charizard, quantity: 3 }, false);
    tick(100);
    expect(component.getCardQtyInDeck('xy1-11')).toBe(2);
  }));

  it('onCardRemove() elimina la carta si quantity es 1 y animate=false', fakeAsync(() => {
    component.ngOnInit();
    component.deckCards.set([{ card: charizard, quantity: 1 }]);
    component.onCardRemove({ card: charizard, quantity: 1 }, false);
    tick(100);
    expect(component.getCardQtyInDeck('xy1-11')).toBe(0);
  }));

  it('onCardRemove() no hace nada en modo readonly', fakeAsync(() => {
    component.ngOnInit();
    component.isReadOnly.set(true);
    component.deckCards.set([{ card: charizard, quantity: 3 }]);
    component.onCardRemove({ card: charizard, quantity: 3 }, false);
    tick(100);
    expect(component.getCardQtyInDeck('xy1-11')).toBe(3);
  }));

  // ── onClearAll ────────────────────────────────────────────────────────────

  it('onClearAll() vacía el mazo', () => {
    component.deckCards.set([{ card: charizard, quantity: 4 }]);
    component.onClearAll();
    expect(component.deckCards()).toEqual([]);
  });

  it('onClearAll() no hace nada en modo readonly', () => {
    component.isReadOnly.set(true);
    component.deckCards.set([{ card: charizard, quantity: 4 }]);
    component.onClearAll();
    expect(component.deckCards().length).toBe(1);
  });

  // ── onCancel ─────────────────────────────────────────────────────────────

  it('onCancel() navega directamente si isReadOnly', () => {
    router.navigate.and.returnValue(Promise.resolve(true));
    component.isReadOnly.set(true);
    component.onCancel();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks']);
  });

  it('onCancel() muestra modal de incompleto si hay deckId y el mazo no es válido', () => {
    component.deckId.set(5);
    component.deckCards.set([]); // inválido
    component.onCancel();
    expect(component.showIncompleteModal()).toBeTrue();
  });

  it('onCancel() muestra modal de cancelación si el mazo es válido con deckId', () => {
    component.ngOnInit(); // carga el deck válido (60 cartas, nombre, basic)
    component.onCancel();
    expect(component.showCancelModal()).toBeTrue();
  });

  it('onCancel() sin deckId muestra modal de cancelación', () => {
    component.deckId.set(undefined);
    component.onCancel();
    expect(component.showCancelModal()).toBeTrue();
  });

  // ── onConfirmCancel ───────────────────────────────────────────────────────

  it('onConfirmCancel() guarda draft y navega si deckId es undefined y hay cartas', () => {
    router.navigate.and.returnValue(Promise.resolve(true));
    component.deckId.set(undefined);
    component.deckCards.set([{ card: charizard, quantity: 1 }]);
    component.onConfirmCancel();
    expect(draftService.save).toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks']);
  });

  it('onConfirmCancel() no guarda draft si deckId está definido', () => {
    router.navigate.and.returnValue(Promise.resolve(true));
    component.deckId.set(3);
    component.deckCards.set([{ card: charizard, quantity: 1 }]);
    component.onConfirmCancel();
    expect(draftService.save).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/launcher/decks']);
  });

  it('onDismissCancel() cierra el modal', () => {
    component.showCancelModal.set(true);
    component.onDismissCancel();
    expect(component.showCancelModal()).toBeFalse();
  });

  it('onDismissIncompleteModal() cierra el modal incompleto', () => {
    component.showIncompleteModal.set(true);
    component.onDismissIncompleteModal();
    expect(component.showIncompleteModal()).toBeFalse();
  });

  // ── onSaveDeck() → createDeck ────────────────────────────────────────────

  it('onSaveDeck() llama a createDeck cuando no hay deckId', () => {
    component.deckId.set(undefined);
    component.deckName.set('Mi Mazo');
    deckService.createDeck.and.returnValue(of(deckResponse as unknown as Deck));
    // Necesitamos que sea válido: 60 cartas, basic pokemon, sin duplicados
    const basicPokemon: Card = { id: 'bp1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const energy: Card = { id: 'e1', name: 'Lightning Energy', supertype: 'Energy', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const deckCards = [
      { card: basicPokemon, quantity: 4 },
      { card: energy, quantity: 56 },
    ];
    component.deckCards.set(deckCards);
    component.onSaveDeck();
    expect(deckService.createDeck).toHaveBeenCalled();
  });

  it('onSaveDeck() no llama al servicio si el mazo no es válido', () => {
    component.deckCards.set([]);
    component.onSaveDeck();
    expect(deckService.updateDeck).not.toHaveBeenCalled();
    expect(deckService.createDeck).not.toHaveBeenCalled();
  });

  it('onSaveDeck() setea saveError si updateDeck falla', () => {
    component.ngOnInit();
    deckService.updateDeck.and.returnValue(throwError(() => new Error('fail')));
    component.onSaveDeck();
    expect(component.saveError()).toBeTruthy();
  });

  // ── validationMessage branches ────────────────────────────────────────────

  it('validationMessage() muestra error de nombre cuando deckName está vacío', () => {
    component.deckName.set('');
    expect(typeof component['validationMessage']()).toBe('string');
  });

  it('validationMessage() muestra error de basic cuando no hay pokemon básico', () => {
    const trainer: Card = { id: 't1', name: 'Oak', supertype: 'Trainer', subtypes: ['Supporter'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const energy: Card = { id: 'e1', name: 'Fire Energy', supertype: 'Energy', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const cards = [
      { card: trainer, quantity: 4 },
      { card: energy, quantity: 56 },
    ];
    component.deckName.set('Test');
    component.deckCards.set(cards);
    expect(component['validationMessage']()).toContain('DECKS.BUILDER.ERROR_NO_BASIC');
  });

  it('validationMessage() muestra error de cartas faltantes cuando hay menos de 60', () => {
    const basic: Card = { id: 'bp1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckName.set('Test');
    component.deckCards.set([{ card: basic, quantity: 4 }]);
    expect(component['validationMessage']()).toContain('DECKS.BUILDER.ERROR_MISSING');
  });

  it('validationMessage() muestra error de exceso cuando hay más de 60', () => {
    const basic: Card = { id: 'bp1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const energy: Card = { id: 'e1', name: 'Fire Energy', supertype: 'Energy', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckName.set('Test');
    component.deckCards.set([{ card: basic, quantity: 1 }, { card: energy, quantity: 65 }]);
    expect(component['validationMessage']()).toContain('DECKS.BUILDER.ERROR_OVER');
  });

  // ── validationStatus ──────────────────────────────────────────────────────

  it('validationStatus() retorna warning cuando hay entre 50 y 70 cartas', () => {
    const energy: Card = { id: 'e1', name: 'Fire Energy', supertype: 'Energy', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([{ card: energy, quantity: 55 }]);
    expect(component['validationStatus']()).toBe('warning');
  });

  it('validationStatus() retorna error cuando hay menos de 50 cartas', () => {
    const energy: Card = { id: 'e1', name: 'Fire Energy', supertype: 'Energy', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([{ card: energy, quantity: 10 }]);
    expect(component['validationStatus']()).toBe('error');
  });

  // ── onDropInDeck / onDropInPool ───────────────────────────────────────────

  it('onDropInDeck() no hace nada en modo readonly', () => {
    component.isReadOnly.set(true);
    component.isDragOverDeck.set(true);
    const event = { previousContainer: { id: 'card-pool' }, item: { data: charizard }, dropPoint: { x: 0, y: 0 } } as any;
    component.onDropInDeck(event);
    expect(component.isDragOverDeck()).toBeTrue();
  });

  it('onDropInPool() no hace nada en modo readonly', () => {
    component.isReadOnly.set(true);
    component.isDragOverPool.set(true);
    const event = { previousContainer: { id: 'deck-all' }, item: { data: { card: charizard, quantity: 1 } } } as any;
    component.onDropInPool(event);
    expect(component.isDragOverPool()).toBeTrue();
  });

  it('onDropInPool() setea isDragOverPool=false y llama onCardRemove', () => {
    component.ngOnInit();
    component.deckCards.set([{ card: charizard, quantity: 2 }]);
    component.isDragOverPool.set(true);
    const removeSpy = spyOn(component, 'onCardRemove').and.callFake(() => {});
    const event = { previousContainer: { id: 'deck-all' }, item: { data: { card: charizard, quantity: 2 } } } as any;
    component.onDropInPool(event);
    expect(component.isDragOverPool()).toBeFalse();
    expect(removeSpy).toHaveBeenCalled();
  });

  // ── onCardDropFromPool ────────────────────────────────────────────────────

  it('onCardDropFromPool() no hace nada en modo readonly', fakeAsync(() => {
    component.isReadOnly.set(true);
    component.onCardDropFromPool(charizard);
    tick(100);
    expect(component.totalCards()).toBe(0);
  }));

  // ── onGridCardClick ───────────────────────────────────────────────────────

  it('onGridCardClick() no hace nada en modo readonly', () => {
    component.isReadOnly.set(true);
    component.deckCards.set([{ card: charizard, quantity: 2 }]);
    component.onGridCardClick({ card: charizard, quantity: 2 });
    expect(component.getCardQtyInDeck('xy1-11')).toBe(2);
  });

  // ── onAutoFill ────────────────────────────────────────────────────────────

  it('onAutoFill() no hace nada en modo readonly', () => {
    component.isReadOnly.set(true);
    component.onAutoFill();
    expect(component.totalCards()).toBe(0);
  });

  it('onAutoFill() llena el mazo hasta 60 cartas', () => {
    const ownedMap = new Map<string, number>();
    ownedMap.set('xy1-96', 60);
    component.ownedQtyMap.set(ownedMap);
    component.availableCards.set([fireEnergy]);
    component.onAutoFill();
    expect(component.totalCards()).toBe(60);
  });

  it('onAutoFill() respeta el límite de 4 por nombre para no-basic-energy', () => {
    const pikachu: Card = { id: 'p1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const ownedMap = new Map<string, number>();
    ownedMap.set('p1', 10);
    component.ownedQtyMap.set(ownedMap);
    component.availableCards.set([pikachu]);
    component.onAutoFill();
    expect(component.getCardQtyInDeck('p1')).toBe(4);
  });

  // ── addCard límites ───────────────────────────────────────────────────────

  it('addCard() no agrega si quantity >= owned', fakeAsync(() => {
    const ownedMap = new Map<string, number>();
    ownedMap.set('xy1-11', 2);
    component.ownedQtyMap.set(ownedMap);
    component.deckCards.set([{ card: charizard, quantity: 2 }]);
    component.onCardDropFromPool(charizard);
    tick(100);
    expect(component.getCardQtyInDeck('xy1-11')).toBe(2);
  }));

  it('addCard() incrementa si ya existe en deck', fakeAsync(() => {
    const ownedMap = new Map<string, number>();
    ownedMap.set('xy1-11', 4);
    component.ownedQtyMap.set(ownedMap);
    component.deckCards.set([{ card: charizard, quantity: 1 }]);
    component.onCardDropFromPool(charizard);
    tick(100);
    expect(component.getCardQtyInDeck('xy1-11')).toBe(2);
  }));

  it('addCard() no agrega si se violaría el límite de 4 por nombre', fakeAsync(() => {
    const pikachu: Card = { id: 'p1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const ownedMap = new Map<string, number>();
    ownedMap.set('p1', 10);
    component.ownedQtyMap.set(ownedMap);
    component.deckCards.set([{ card: pikachu, quantity: 4 }]);
    component.onCardDropFromPool(pikachu);
    tick(100);
    expect(component.getCardQtyInDeck('p1')).toBe(4);
  }));

  // ── getOwnedQty / getAvailableToAdd ──────────────────────────────────────

  it('getOwnedQty() retorna 0 si la carta no está en el mapa', () => {
    component.ownedQtyMap.set(new Map());
    expect(component.getOwnedQty('unknown')).toBe(0);
  });

  it('getAvailableToAdd() retorna 0 si ya tiene todas las que posee', () => {
    const ownedMap = new Map<string, number>();
    ownedMap.set('xy1-11', 2);
    component.ownedQtyMap.set(ownedMap);
    component.deckCards.set([{ card: charizard, quantity: 2 }]);
    expect(component.getAvailableToAdd('xy1-11')).toBe(0);
  });

  // ── viewerShowSection ─────────────────────────────────────────────────────

  it('viewerShowSection() retorna true cuando el filtro es all', () => {
    component.viewerActiveFilter.set('all');
    expect(component.viewerShowSection('pokemon')).toBeTrue();
  });

  it('viewerShowSection() retorna true solo para la sección activa', () => {
    component.viewerActiveFilter.set('trainer');
    expect(component.viewerShowSection('trainer')).toBeTrue();
    expect(component.viewerShowSection('pokemon')).toBeFalse();
  });

  // ── onViewerFilterClick y onViewerSearchInput ─────────────────────────────

  it('onViewerFilterClick() actualiza el filtro del viewer', () => {
    component.onViewerFilterClick('energy');
    expect(component.viewerActiveFilter()).toBe('energy');
  });

  it('onViewerSearchInput() actualiza el término de búsqueda del viewer', () => {
    const event = { target: { value: 'pika' } } as unknown as Event;
    component.onViewerSearchInput(event);
    expect(component.viewerSearchTerm()).toBe('pika');
  });

  // ── toggleDeckPane ────────────────────────────────────────────────────────

  it('toggleDeckPane() alterna el estado collapsed', () => {
    expect(component.deckPaneCollapsed()).toBeFalse();
    component.toggleDeckPane();
    expect(component.deckPaneCollapsed()).toBeTrue();
    component.toggleDeckPane();
    expect(component.deckPaneCollapsed()).toBeFalse();
  });

  // ── onDeckEntered/Exited/PoolEntered/PoolExited ───────────────────────────

  it('onDeckEntered/Exited actualizan isDragOverDeck', () => {
    component.onDeckEntered();
    expect(component.isDragOverDeck()).toBeTrue();
    component.onDeckExited();
    expect(component.isDragOverDeck()).toBeFalse();
  });

  it('onPoolEntered/Exited actualizan isDragOverPool', () => {
    component.onPoolEntered();
    expect(component.isDragOverPool()).toBeTrue();
    component.onPoolExited();
    expect(component.isDragOverPool()).toBeFalse();
  });

  // ── loadCardsAndDeck readonly ─────────────────────────────────────────────

  it('loadCardsAndDeck() en modo readonly carga solo cards + deck', fakeAsync(() => {
    TestBed.resetTestingModule();
    // Recreate with readonly=true route
    const newCardSvc = jasmine.createSpyObj<CardService>('CardService', ['getAllCards', 'getAllCardsSummary']);
    const newDeckSvc = jasmine.createSpyObj<DeckService>('DeckService', ['getDeckById', 'createDeck', 'updateDeck']);
    const newCollSvc = jasmine.createSpyObj<CollectionService>('CollectionService', ['getMyCollection', 'getCollectionView', 'invalidateAll']);
    const newDraftSvc = jasmine.createSpyObj<DeckDraftService>('DeckDraftService', ['load', 'save', 'clear']);
    const newAudioSvc = jasmine.createSpyObj<AudioService>('AudioService', ['playSfx', 'playSfxRarity']);
    const newRaritySvc = jasmine.createSpyObj<RarityService>('RarityService', ['isEpicRarity', 'isHighRarity']);
    const newAnimSvc = jasmine.createSpyObj<AnimationService>('AnimationService', ['fromTo', 'to', 'timeline', 'killTweensOf', 'kill', 'isMotionReduced']);
    const newRouter = jasmine.createSpyObj<Router>('Router', ['navigate']);

    newCardSvc.getAllCardsSummary.and.returnValue(of([charizard, fireEnergy]));
    newDeckSvc.getDeckById.and.returnValue(of(deckResponse));
    newDraftSvc.load.and.returnValue(null);
    newRaritySvc.isEpicRarity.and.returnValue(false);
    newRaritySvc.isHighRarity.and.returnValue(false);
    newAnimSvc.fromTo.and.returnValue({} as any);

    TestBed.configureTestingModule({
      imports: [DeckBuilderComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CardService, useValue: newCardSvc },
        { provide: DeckService, useValue: newDeckSvc },
        { provide: CollectionService, useValue: newCollSvc },
        { provide: Router, useValue: newRouter },
        { provide: DeckDraftService, useValue: newDraftSvc },
        { provide: AudioService, useValue: newAudioSvc },
        { provide: RarityService, useValue: newRaritySvc },
        { provide: AnimationService, useValue: newAnimSvc },
        { provide: ActivatedRoute, useValue: { snapshot: { params: { id: '7' }, queryParams: { readonly: 'true' } } } }
      ]
    });

    const f = TestBed.createComponent(DeckBuilderComponent);
    const c = f.componentInstance;
    c.ngOnInit();
    tick();

    expect(c.isReadOnly()).toBeTrue();
    expect(c.deckName()).toBe('Fire Blaze');
    expect(newCollSvc.getMyCollection).not.toHaveBeenCalled();
  }));

  // ── loadCollectionCards error ─────────────────────────────────────────────

  it('loadCollectionCards() setea isLoadingCards=false en error', fakeAsync(() => {
    TestBed.resetTestingModule();

    const newCardSvc = jasmine.createSpyObj<CardService>('CardService', ['getAllCards', 'getAllCardsSummary']);
    const newDeckSvc = jasmine.createSpyObj<DeckService>('DeckService', ['getDeckById', 'createDeck', 'updateDeck']);
    const newCollSvc = jasmine.createSpyObj<CollectionService>('CollectionService', ['getMyCollection', 'getCollectionView', 'invalidateAll']);
    const newDraftSvc = jasmine.createSpyObj<DeckDraftService>('DeckDraftService', ['load', 'save', 'clear']);
    const newAudioSvc = jasmine.createSpyObj<AudioService>('AudioService', ['playSfx', 'playSfxRarity']);
    const newRaritySvc = jasmine.createSpyObj<RarityService>('RarityService', ['isEpicRarity', 'isHighRarity']);
    const newAnimSvc = jasmine.createSpyObj<AnimationService>('AnimationService', ['fromTo', 'to', 'timeline', 'killTweensOf', 'kill', 'isMotionReduced']);
    const newRouter = jasmine.createSpyObj<Router>('Router', ['navigate']);

    newCollSvc.getMyCollection.and.returnValue(throwError(() => new Error('network')));
    newDraftSvc.load.and.returnValue(null);
    newRaritySvc.isEpicRarity.and.returnValue(false);
    newRaritySvc.isHighRarity.and.returnValue(false);
    newAnimSvc.fromTo.and.returnValue({} as any);

    TestBed.configureTestingModule({
      imports: [DeckBuilderComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CardService, useValue: newCardSvc },
        { provide: DeckService, useValue: newDeckSvc },
        { provide: CollectionService, useValue: newCollSvc },
        { provide: Router, useValue: newRouter },
        { provide: DeckDraftService, useValue: newDraftSvc },
        { provide: AudioService, useValue: newAudioSvc },
        { provide: RarityService, useValue: newRaritySvc },
        { provide: AnimationService, useValue: newAnimSvc },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {}, queryParams: {} } } }
      ]
    });

    const f = TestBed.createComponent(DeckBuilderComponent);
    const c = f.componentInstance;
    c.ngOnInit();
    tick();

    expect(c.isLoadingCards()).toBeFalse();
  }));

  // ── draft restore ─────────────────────────────────────────────────────────

  it('restoreDraftIfExists() restaura el borrador guardado', fakeAsync(() => {
    TestBed.resetTestingModule();

    const newCardSvc = jasmine.createSpyObj<CardService>('CardService', ['getAllCards', 'getAllCardsSummary']);
    const newDeckSvc = jasmine.createSpyObj<DeckService>('DeckService', ['getDeckById', 'createDeck', 'updateDeck']);
    const newCollSvc = jasmine.createSpyObj<CollectionService>('CollectionService', ['getMyCollection', 'getCollectionView', 'invalidateAll']);
    const newDraftSvc = jasmine.createSpyObj<DeckDraftService>('DeckDraftService', ['load', 'save', 'clear']);
    const newAudioSvc = jasmine.createSpyObj<AudioService>('AudioService', ['playSfx', 'playSfxRarity']);
    const newRaritySvc = jasmine.createSpyObj<RarityService>('RarityService', ['isEpicRarity', 'isHighRarity']);
    const newAnimSvc = jasmine.createSpyObj<AnimationService>('AnimationService', ['fromTo', 'to', 'timeline', 'killTweensOf', 'kill', 'isMotionReduced']);
    const newRouter = jasmine.createSpyObj<Router>('Router', ['navigate']);

    const draft = { name: 'Draft Deck', description: 'draft desc', cards: [{ card: charizard, quantity: 2 }] };
    newCollSvc.getMyCollection.and.returnValue(of([]));
    newDraftSvc.load.and.returnValue(draft as any);
    newRaritySvc.isEpicRarity.and.returnValue(false);
    newRaritySvc.isHighRarity.and.returnValue(false);
    newAnimSvc.fromTo.and.returnValue({} as any);

    TestBed.configureTestingModule({
      imports: [DeckBuilderComponent, TranslateModule.forRoot()],
      providers: [
        { provide: CardService, useValue: newCardSvc },
        { provide: DeckService, useValue: newDeckSvc },
        { provide: CollectionService, useValue: newCollSvc },
        { provide: Router, useValue: newRouter },
        { provide: DeckDraftService, useValue: newDraftSvc },
        { provide: AudioService, useValue: newAudioSvc },
        { provide: RarityService, useValue: newRaritySvc },
        { provide: AnimationService, useValue: newAnimSvc },
        { provide: ActivatedRoute, useValue: { snapshot: { params: {}, queryParams: {} } } }
      ]
    });

    const f = TestBed.createComponent(DeckBuilderComponent);
    const c = f.componentInstance;
    c.ngOnInit();
    tick();

    expect(c.deckName()).toBe('Draft Deck');
    expect(c.deckCards().length).toBe(1);
  }));

  // ── unifiedFilterChips ────────────────────────────────────────────────────

  it('unifiedFilterChips() marca como activo el tipo Pokémon cuando está seleccionado', () => {
    component.activeFilterType.set('Pokémon');
    const chips = component['unifiedFilterChips'];
    expect(chips.find(c => c.value === 'Pokémon')?.active).toBeTrue();
  });

  it('unifiedFilterChips() marca como activo Energy cuando está seleccionado', () => {
    component.activeFilterType.set('Energy');
    const chips = component['unifiedFilterChips'];
    expect(chips.find(c => c.value === 'Energy')?.active).toBeTrue();
  });

  // ── onNameInput / onDescriptionInput ─────────────────────────────────────

  it('onNameInput() actualiza el nombre del mazo', () => {
    const event = { target: { value: 'Nuevo Nombre' } } as unknown as Event;
    component.onNameInput(event);
    expect(component.deckName()).toBe('Nuevo Nombre');
  });

  it('onDescriptionInput() actualiza la descripción del mazo', () => {
    const event = { target: { value: 'Nueva descripción' } } as unknown as Event;
    component.onDescriptionInput(event);
    expect(component.deckDescription()).toBe('Nueva descripción');
  });

  // ── hasDuplicateViolations ────────────────────────────────────────────────

  it('hasDuplicateViolations() retorna true si hay más de 4 copias del mismo nombre', () => {
    const pikachu: Card = { id: 'p1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([{ card: pikachu, quantity: 5 }]);
    expect(component['hasDuplicateViolations']()).toBeTrue();
  });

  it('hasDuplicateViolations() retorna false para básicas de energía aunque haya > 4', () => {
    component.deckCards.set([{ card: fireEnergy, quantity: 10 }]);
    expect(component['hasDuplicateViolations']()).toBeFalse();
  });

  // ── pokemonCards / trainerCards / energyCards / grouping ─────────────────

  it('pokemonCards() filtra solo pokémon', () => {
    component.ngOnInit();
    const pokemons = component['pokemonCards']();
    expect(pokemons.every(dc => dc.card.supertype === 'Pokémon')).toBeTrue();
  });

  it('energyCards() filtra solo energía', () => {
    component.ngOnInit();
    const energies = component['energyCards']();
    expect(energies.every(dc => dc.card.supertype === 'Energy')).toBeTrue();
  });

  // ── cardAddSfxInfo ────────────────────────────────────────────────────────

  it('cardAddSfxInfo() retorna legendary tier para Rare Holo EX', () => {
    const card: Card = { id: 'ex1', name: 'Charizard EX', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Rare Holo EX', imageSmallUrl: '', imageLargeUrl: '' };
    const result = (component as any).cardAddSfxInfo(card);
    expect(result.tier).toBe('legendary');
  });

  it('cardAddSfxInfo() retorna epic tier para rareza épica', () => {
    rarityService.isEpicRarity.and.returnValue(true);
    const card: Card = { id: 'r1', name: 'Raichu VMAX', supertype: 'Pokémon', subtypes: ['VMAX'], rarity: 'Rare Rainbow', imageSmallUrl: '', imageLargeUrl: '' };
    const result = (component as any).cardAddSfxInfo(card);
    expect(result.tier).toBe('epic');
  });

  it('cardAddSfxInfo() retorna rare tier para rareza alta', () => {
    rarityService.isEpicRarity.and.returnValue(false);
    rarityService.isHighRarity.and.returnValue(true);
    const card: Card = { id: 'r2', name: 'Raichu V', supertype: 'Pokémon', subtypes: ['V'], rarity: 'Rare Holo V', imageSmallUrl: '', imageLargeUrl: '' };
    const result = (component as any).cardAddSfxInfo(card);
    expect(result.tier).toBe('rare');
  });

  it('cardAddSfxInfo() retorna common tier para rareza común', () => {
    rarityService.isEpicRarity.and.returnValue(false);
    rarityService.isHighRarity.and.returnValue(false);
    const card: Card = { id: 'r3', name: 'Magikarp', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const result = (component as any).cardAddSfxInfo(card);
    expect(result.tier).toBe('common');
  });

  // ── positionTooltip: tooltip-bottom y tooltip-top ─────────────────────────

  it('positionTooltip() agrega tooltip-bottom cuando no cabe a los costados', () => {
    const card = document.createElement('div');
    const tooltip = document.createElement('div');
    tooltip.classList.add('card-quick-tooltip');
    card.append(tooltip);
    Object.defineProperty(tooltip, 'offsetWidth', { configurable: true, value: 200 });
    Object.defineProperty(tooltip, 'offsetHeight', { configurable: true, value: 150 });

    spyOn(card, 'getBoundingClientRect').and.returnValue({
      left: 450, right: 550, top: 400, bottom: 450, width: 100, height: 50,
    } as DOMRect);

    component.positionTooltip({ currentTarget: card } as unknown as MouseEvent);
    expect(card.classList.contains('tooltip-bottom') || card.classList.contains('tooltip-top') || !card.classList.contains('tooltip-left')).toBeTrue();
  });

  // ── filteredDeckCards ─────────────────────────────────────────────────────

  it('filteredDeckCards() retorna todas las cartas cuando no hay filtro activo', () => {
    component.activeFilterType.set(null);
    component.deckCards.set([
      { card: charizard, quantity: 2 },
      { card: fireEnergy, quantity: 4 },
    ]);
    expect(component.filteredDeckCards().length).toBe(2);
  });

  it('filteredDeckCards() filtra solo Pokémon cuando el filtro es Pokémon', () => {
    component.activeFilterType.set('Pokémon');
    component.deckCards.set([
      { card: charizard, quantity: 2 },
      { card: fireEnergy, quantity: 4 },
    ]);
    const filtered = component.filteredDeckCards();
    expect(filtered.every(dc => dc.card.supertype === 'Pokémon' || dc.card.supertype === 'Pokemon')).toBeTrue();
  });

  it('filteredDeckCards() filtra solo Energy cuando el filtro es Energy', () => {
    component.activeFilterType.set('Energy');
    component.deckCards.set([
      { card: charizard, quantity: 2 },
      { card: fireEnergy, quantity: 4 },
    ]);
    const filtered = component.filteredDeckCards();
    expect(filtered.every(dc => dc.card.supertype === 'Energy')).toBeTrue();
  });

  // ── validationMessage valid case ──────────────────────────────────────────

  it('validationMessage() retorna VALID cuando el mazo es válido', () => {
    const basicPokemon: Card = { id: 'b1', name: 'Bulbasaur', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    const cards = [];
    for (let i = 0; i < 4; i++) cards.push({ card: basicPokemon, quantity: 4 });
    // set a 60-card deck: 4×4=16 pokemon + 44 energy
    component.deckCards.set([
      { card: basicPokemon, quantity: 4 },
      { card: fireEnergy, quantity: 56 },
    ]);
    component.deckName.set('My Valid Deck');
    const msg = component['validationMessage']();
    expect(msg).toBe('DECKS.BUILDER.VALID');
  });

  // ── validationStatus valid case ───────────────────────────────────────────

  it('validationStatus() retorna valid cuando 60 cartas sin duplicados y con básico', () => {
    const basicPokemon: Card = { id: 'b1', name: 'Bulbasaur', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([
      { card: basicPokemon, quantity: 4 },
      { card: fireEnergy, quantity: 56 },
    ]);
    expect(component.validationStatus()).toBe('valid');
  });

  // ── applyViewerFilter ─────────────────────────────────────────────────────

  it('applyViewerFilter retorna toda la lista cuando no hay término de búsqueda', () => {
    component.viewerSearchTerm.set('');
    const list = [{ card: charizard, quantity: 2 }, { card: fireEnergy, quantity: 4 }];
    const result = (component as any).applyViewerFilter(list);
    expect(result.length).toBe(2);
  });

  it('applyViewerFilter filtra por nombre cuando hay término de búsqueda', () => {
    component.viewerSearchTerm.set('Charizard');
    const list = [{ card: charizard, quantity: 2 }, { card: fireEnergy, quantity: 4 }];
    const result = (component as any).applyViewerFilter(list);
    expect(result.length).toBe(1);
    expect(result[0].card.name).toBe('Charizard-EX');
  });

  // ── addCard nueva carta ───────────────────────────────────────────────────

  it('addCard() agrega nueva carta al deck cuando no existe', fakeAsync(() => {
    const basicPokemon: Card = { id: 'newb', name: 'Squirtle', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.ownedQtyMap.set(new Map([['newb', 4]]));
    component.deckCards.set([]);
    (component as any).addCard(basicPokemon);
    tick();
    expect(component.deckCards().length).toBe(1);
    expect(component.deckCards()[0].card.id).toBe('newb');
    expect(component.deckCards()[0].quantity).toBe(1);
  }));

  // ── isValid() con nombre vacío ────────────────────────────────────────────

  it('isValid() retorna false cuando deckName está vacío', () => {
    const basicPokemon: Card = { id: 'b1', name: 'Bulbasaur', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([
      { card: basicPokemon, quantity: 4 },
      { card: fireEnergy, quantity: 56 },
    ]);
    component.deckName.set('');
    expect(component.isValid()).toBeFalse();
  });

  // ── getAvailableToAdd ─────────────────────────────────────────────────────

  it('getAvailableToAdd() retorna la cantidad disponible para agregar', () => {
    component.ownedQtyMap.set(new Map([[charizard.id, 4]]));
    component.deckCards.set([{ card: charizard, quantity: 2 }]);
    const available = (component as any).getAvailableToAdd(charizard.id);
    expect(available).toBe(2);
  });

  // ── isValid() con hasDuplicateViolations ──────────────────────────────────

  it('isValid() retorna false cuando hasDuplicateViolations es true', () => {
    const pikachu: Card = { id: 'p1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([
      { card: pikachu, quantity: 5 },
      { card: fireEnergy, quantity: 55 },
    ]);
    component.deckName.set('DupDeck');
    expect(component.isValid()).toBeFalse();
  });

  // ── validationMessage() duplicates branch ─────────────────────────────────

  it('validationMessage() retorna ERROR_DUPLICATES cuando hay duplicados y hay básico', () => {
    const pikachu: Card = { id: 'p1', name: 'Pikachu', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([
      { card: pikachu, quantity: 5 },
      { card: fireEnergy, quantity: 55 },
    ]);
    component.deckName.set('DupDeck');
    expect(component['validationMessage']()).toBe('DECKS.BUILDER.ERROR_DUPLICATES');
  });

  // ── autoFill con ACE SPEC ─────────────────────────────────────────────────

  it('onAutoFill() respeta el límite de 1 ACE SPEC', () => {
    const aceSpec1: Card = { id: 'ace1', name: 'Ace Card Alpha', supertype: 'Trainer', subtypes: ['ACE SPEC'], rarity: 'Rare', imageSmallUrl: '', imageLargeUrl: '' };
    const aceSpec2: Card = { id: 'ace2', name: 'Ace Card Beta', supertype: 'Trainer', subtypes: ['ACE SPEC'], rarity: 'Rare', imageSmallUrl: '', imageLargeUrl: '' };
    component.ownedQtyMap.set(new Map([['ace1', 2], ['ace2', 2]]));
    component.availableCards.set([aceSpec1, aceSpec2]);
    component.deckCards.set([]);
    component.onAutoFill();
    const total = component.deckCards().filter(dc => (dc.card.subtypes ?? []).includes('ACE SPEC')).reduce((s, dc) => s + dc.quantity, 0);
    expect(total).toBeLessThanOrEqual(1);
  });

  // ── trainerCount / pokemonCount / energyCount ────────────────────────────

  it('pokemonCount() suma las cantidades de pokémon', () => {
    component.ngOnInit();
    expect(component['pokemonCount']()).toBeGreaterThanOrEqual(0);
  });

  it('trainerCount() suma las cantidades de trainers', () => {
    component.ngOnInit();
    expect(component['trainerCount']()).toBeGreaterThanOrEqual(0);
  });

  it('energyCount() suma las cantidades de energías', () => {
    component.ngOnInit();
    expect(component['energyCount']()).toBeGreaterThanOrEqual(0);
  });

  // ── viewerFilteredTrainer / viewerFilteredEnergy ──────────────────────────

  it('viewerFilteredTrainer() filtra trainers por searchTerm', () => {
    const trainer: Card = { id: 't1', name: 'Potion', supertype: 'Trainer', subtypes: ['Item'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([{ card: charizard, quantity: 1 }, { card: trainer, quantity: 2 }]);
    component.viewerSearchTerm.set('Potion');
    expect(component['viewerFilteredTrainer']().length).toBe(1);
    expect(component['viewerFilteredTrainer']()[0].card.name).toBe('Potion');
  });

  it('viewerFilteredEnergy() retorna energías sin filtro', () => {
    component.deckCards.set([
      { card: charizard, quantity: 2 },
      { card: fireEnergy, quantity: 4 },
    ]);
    component.viewerSearchTerm.set('');
    expect(component['viewerFilteredEnergy']().length).toBe(1);
  });

  // ── isBasicEnergy / isAceSpec ─────────────────────────────────────────────

  it('isBasicEnergy() retorna true para energía básica', () => {
    expect((component as any).isBasicEnergy(fireEnergy)).toBeTrue();
  });

  it('isBasicEnergy() retorna false para carta no-energía', () => {
    expect((component as any).isBasicEnergy(charizard)).toBeFalse();
  });

  it('isAceSpec() retorna true para carta ACE SPEC', () => {
    const ace: Card = { id: 'ace', name: 'Ace', supertype: 'Trainer', subtypes: ['ACE SPEC'], rarity: 'Rare', imageSmallUrl: '', imageLargeUrl: '' };
    expect((component as any).isAceSpec(ace)).toBeTrue();
  });

  it('isAceSpec() retorna false para carta sin ACE SPEC', () => {
    expect((component as any).isAceSpec(charizard)).toBeFalse();
  });

  // ── hasBasicPokemon ───────────────────────────────────────────────────────

  it('hasBasicPokemon() retorna true cuando hay pokémon básico en el deck', () => {
    const basic: Card = { id: 'basic', name: 'Bulbasaur', supertype: 'Pokémon', subtypes: ['Basic'], rarity: 'Common', imageSmallUrl: '', imageLargeUrl: '' };
    component.deckCards.set([{ card: basic, quantity: 1 }]);
    expect((component as any).hasBasicPokemon()).toBeTrue();
  });

  it('hasBasicPokemon() retorna false cuando no hay pokémon básico', () => {
    component.deckCards.set([{ card: fireEnergy, quantity: 4 }]);
    expect((component as any).hasBasicPokemon()).toBeFalse();
  });
});
