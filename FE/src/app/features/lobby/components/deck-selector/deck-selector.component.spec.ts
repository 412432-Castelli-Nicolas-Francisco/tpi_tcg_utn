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

  it('renders the selected deck and its cover', () => {
    const selected = fixture.debugElement.query(By.css('.selected-card'));
    const cover = selected.query(By.css('.deck-cover')).nativeElement as HTMLImageElement;

    expect(selected.nativeElement.textContent).toContain(validDeck.name);
    expect(cover.getAttribute('src')).toBe('/cards/xerneas.png');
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

  it('uses the card back when no preview is available', () => {
    expect(component.coverUrl(invalidDeck)).toBe('/card-back.png');
  });
});
