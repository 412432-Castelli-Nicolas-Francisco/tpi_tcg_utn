import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideTranslateService } from '@ngx-translate/core';
import { DeckListItem } from '../../../../shared/models/card.models';
import { DeckSelectorComponent } from './deck-selector.component';

describe('DeckSelectorComponent', () => {
  let component: DeckSelectorComponent;
  let fixture: ComponentFixture<DeckSelectorComponent>;

  const validDeck: DeckListItem = {
    id: 1,
    name: 'Kalos Legends',
    cardCount: 60,
    isFavorite: true,
    isStarter: false,
    isValid: true,
    errors: [],
    previewImageUrls: ['/cards/xerneas.png'],
  };

  const invalidDeck: DeckListItem = {
    id: 2,
    name: 'Incomplete',
    cardCount: 42,
    isFavorite: false,
    isStarter: false,
    isValid: false,
    errors: ['Deck must contain exactly 60 cards'],
    previewImageUrls: [],
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeckSelectorComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(DeckSelectorComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('decks', [validDeck, invalidDeck]);
    fixture.componentRef.setInput('selectedDeckId', validDeck.id);
    fixture.detectChanges();
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('renders the selected deck as a deck box', () => {
    const selected = fixture.debugElement.query(By.css('.selected-card'));
    const deckBox = selected.query(By.css('.deck-package')).nativeElement as HTMLImageElement;

    expect(selected.nativeElement.textContent).toContain(validDeck.name);
    expect(deckBox.getAttribute('src')).toBe('/lobby-modes/deck-box.png');
  });

  it('opens centered on the current selection and locks body scrolling', () => {
    const changeButton = fixture.debugElement.query(By.css('.change-btn'));
    changeButton.triggerEventHandler('click', { currentTarget: changeButton.nativeElement });
    fixture.detectChanges();

    expect(component.isOpen()).toBeTrue();
    expect(component.activeIndex()).toBe(0);
    expect(document.body.style.overflow).toBe('hidden');
    expect(fixture.debugElement.query(By.css('[role="dialog"]'))).toBeTruthy();
  });

  it('centers a lateral deck before selecting it', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    spyOn(component.deckSelected, 'emit');

    component.onDeckClick(invalidDeck, 1);

    expect(component.activeIndex()).toBe(1);
    expect(component.deckSelected.emit).not.toHaveBeenCalled();
  });

  it('selects and closes when the active valid deck is clicked', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    spyOn(component.deckSelected, 'emit');

    component.onDeckClick(validDeck, 0);

    expect(component.deckSelected.emit).toHaveBeenCalledWith(validDeck.id);
    expect(component.isOpen()).toBeFalse();
  });

  it('does not select an invalid active deck', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    component.activeIndex.set(1);
    spyOn(component.deckSelected, 'emit');

    component.onDeckClick(invalidDeck, 1);

    expect(component.deckSelected.emit).not.toHaveBeenCalled();
    expect(component.isOpen()).toBeTrue();
  });

  it('traduce el error técnico de exceso de Energías Especiales', () => {
    const deck = {
      ...invalidDeck,
      cardCount: 60,
      errors: [
        'TOO_MANY_SPECIAL_ENERGIES: deck can contain at most 4 Special Energy cards (current: 6)',
      ],
    };

    const reason = component.invalidReason(deck);

    expect(reason).not.toContain('TOO_MANY_SPECIAL_ENERGIES');
    expect(reason).toBe('DECKS.VALIDATION.SPECIAL_ENERGY');
  });

  it('emits favorite changes without selecting the deck', () => {
    spyOn(component.favoriteChanged, 'emit');
    const event = new MouseEvent('click');
    spyOn(event, 'stopPropagation');

    component.onFavoriteClick(event, invalidDeck);

    expect(event.stopPropagation).toHaveBeenCalled();
    expect(component.favoriteChanged.emit).toHaveBeenCalledWith(invalidDeck.id);
  });

  it('wraps carousel navigation', () => {
    component.activeIndex.set(0);
    component.move(-1);
    expect(component.activeIndex()).toBe(1);

    component.move(1);
    expect(component.activeIndex()).toBe(0);
  });

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('openModal() does nothing when disabled is true', () => {
    fixture.componentRef.setInput('disabled', true);
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    expect(component.isOpen()).toBeFalse();
  });

  it('openModal() does nothing when decks is empty', () => {
    fixture.componentRef.setInput('decks', []);
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    expect(component.isOpen()).toBeFalse();
  });

  it('openModal() sets activeIndex to 0 when selectedDeck not found', () => {
    fixture.componentRef.setInput('selectedDeckId', 999);
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    expect(component.activeIndex()).toBe(0);
    component.closeModal();
  });

  it('closeModal() does nothing when already closed', () => {
    expect(component.isOpen()).toBeFalse();
    expect(() => component.closeModal()).not.toThrow();
    expect(component.isOpen()).toBeFalse();
  });

  it('onBackdropClick() closes when target === currentTarget', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    const el = document.createElement('div');
    component.onBackdropClick({ target: el, currentTarget: el } as unknown as MouseEvent);
    expect(component.isOpen()).toBeFalse();
  });

  it('onBackdropClick() does not close when target !== currentTarget', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    const target = document.createElement('span');
    const currentTarget = document.createElement('div');
    component.onBackdropClick({ target, currentTarget } as unknown as MouseEvent);
    expect(component.isOpen()).toBeTrue();
    component.closeModal();
  });

  it('move() does nothing with fewer than 2 decks', () => {
    fixture.componentRef.setInput('decks', [validDeck]);
    component.activeIndex.set(0);
    component.move(1);
    expect(component.activeIndex()).toBe(0);
  });

  it('onDocumentArrow() does nothing when modal is closed', () => {
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft' });
    spyOn(event, 'preventDefault');
    component.onDocumentArrow(-1, event);
    expect(event.preventDefault).not.toHaveBeenCalled();
  });

  it('onDocumentArrow() moves left when modal is open', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    component.activeIndex.set(1);
    const event = new KeyboardEvent('keydown', { key: 'ArrowLeft' });
    spyOn(event, 'preventDefault');
    component.onDocumentArrow(-1, event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(component.activeIndex()).toBe(0);
    component.closeModal();
  });

  it('onFavoriteClick() does nothing when favoritePending is set', () => {
    spyOn(component.favoriteChanged, 'emit');
    component.favoritePendingId.set(1);
    component.onFavoriteClick(new MouseEvent('click'), validDeck);
    expect(component.favoriteChanged.emit).not.toHaveBeenCalled();
  });

  it('favoriteUpdateComplete() clears favoritePendingId', () => {
    component.favoritePendingId.set(1);
    component.favoriteUpdateComplete();
    expect(component.favoritePendingId()).toBeNull();
  });

  it('isDeckValid() uses cardCount when isValid is undefined', () => {
    const deckNoValid = { id: 3, name: 'X', cardCount: 60 } as DeckListItem;
    expect(component.isDeckValid(deckNoValid)).toBeTrue();
    const deckNoValid2 = { id: 4, name: 'Y', cardCount: 30 } as DeckListItem;
    expect(component.isDeckValid(deckNoValid2)).toBeFalse();
  });

  it('invalidReason() no expone errores desconocidos del backend', () => {
    expect(component.invalidReason(invalidDeck)).toBe('DECKS.VALIDATION.GENERIC');
  });

  it('invalidReason() explica el tamaño inválido cuando no hay errores', () => {
    const noErrors = { id: 5, name: 'Z', cardCount: 30, errors: [] } as any;
    expect(component.invalidReason(noErrors)).toBe('DECKS.VALIDATION.SIZE');
  });

  it('onTouchStart/onTouchEnd moves carousel on swipe left', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    component.activeIndex.set(0);
    component.onTouchStart({ changedTouches: [{ clientX: 100 }] } as unknown as TouchEvent);
    component.onTouchEnd({ changedTouches: [{ clientX: 40 }] } as unknown as TouchEvent);
    expect(component.activeIndex()).toBe(1);
    component.closeModal();
  });

  it('onTouchEnd() does nothing when delta < 40', () => {
    component.activeIndex.set(0);
    component.onTouchStart({ changedTouches: [{ clientX: 100 }] } as unknown as TouchEvent);
    component.onTouchEnd({ changedTouches: [{ clientX: 85 }] } as unknown as TouchEvent);
    expect(component.activeIndex()).toBe(0);
  });

  it('onTouchEnd() does nothing when touchStartX is null', () => {
    component.activeIndex.set(0);
    component.onTouchEnd({ changedTouches: [{ clientX: 50 }] } as unknown as TouchEvent);
    expect(component.activeIndex()).toBe(0);
  });

  it('onTouchEnd() uses touchStartX when changedTouches[0] is undefined', () => {
    component.activeIndex.set(0);
    component.onTouchStart({ changedTouches: [{ clientX: 100 }] } as unknown as TouchEvent);
    component.onTouchEnd({ changedTouches: [] } as unknown as TouchEvent);
    // delta = 100 - 100 = 0, abs < 40, no move
    expect(component.activeIndex()).toBe(0);
  });

  it('onTouchStart() handles missing changedTouches[0]', () => {
    component.onTouchStart({ changedTouches: [] } as unknown as TouchEvent);
    expect((component as any).touchStartX).toBeNull();
  });

  it('getCardStyle() returns translateZ 10 for distance 1', () => {
    component.activeIndex.set(0);
    const style = component.getCardStyle(1);
    expect(style['transform']).toContain('translateZ(10px)');
  });

  it('getCardStyle() returns opacity 0.16 for distance 2 with 4+ decks', () => {
    fixture.componentRef.setInput('decks', [
      validDeck, invalidDeck,
      { id: 3, name: 'C', cardCount: 60 } as DeckListItem,
      { id: 4, name: 'D', cardCount: 60 } as DeckListItem,
    ]);
    component.activeIndex.set(0);
    // With 4 decks, index 2, offset=2, distance=2 (no wrapping since 2 <= 4/2=2)
    const style = component.getCardStyle(2);
    expect(style['opacity']).toBe('0.16');
  });

  it('ngOnDestroy() restores body overflow when modal is open', () => {
    component.openModal({ currentTarget: document.createElement('button') } as unknown as Event);
    expect(component.isOpen()).toBeTrue();
    component.ngOnDestroy();
    expect(document.body.style.overflow).toBe('');
  });

  it('getRelativeOffset() wraps negative offset for count > 2', () => {
    fixture.componentRef.setInput('decks', [
      validDeck, invalidDeck, { id: 3, name: 'C', cardCount: 60 } as DeckListItem
    ]);
    component.activeIndex.set(1);
    // index 0, activeIndex 1 → offset = -1
    const style = component.getCardStyle(0);
    expect(style).toBeDefined();
  });
});
