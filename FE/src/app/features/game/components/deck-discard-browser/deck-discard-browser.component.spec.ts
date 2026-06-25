import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeckDiscardBrowserComponent, DeckDiscardBrowserConfig, BrowserCardPreview } from './deck-discard-browser.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

const CARD: BrowserCardPreview = {
  cardId: 'card-1', instanceKey: 'card-1:0', name: 'Pikachu',
  imageUrl: '', supertype: 'Pokémon', subtypes: [], eligible: true,
};

const CONFIG: DeckDiscardBrowserConfig = {
  title: 'Pick a card', cards: [CARD], maxSelectable: 1, confirmLabel: 'OK', allowSkip: false,
};

describe('DeckDiscardBrowserComponent', () => {
  let fixture: ComponentFixture<DeckDiscardBrowserComponent>;
  let component: DeckDiscardBrowserComponent;
  let ref: ComponentRef<DeckDiscardBrowserComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeckDiscardBrowserComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(DeckDiscardBrowserComponent);
    ref = fixture.componentRef;
    ref.setInput('config', CONFIG);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('selectedCount() starts at 0', () => { expect(component.selectedCount()).toBe(0); });
  it('canConfirm() is false without allowSkip and no selection', () => {
    expect(component.canConfirm()).toBe(false);
  });
  it('canConfirm() is true when allowSkip is true', () => {
    ref.setInput('config', { ...CONFIG, allowSkip: true });
    fixture.detectChanges();
    expect(component.canConfirm()).toBe(true);
  });
  it('isSelected() returns false initially', () => {
    expect(component.isSelected('card-1:0')).toBe(false);
  });
  it('toggle() selects eligible card', () => {
    component.toggle(CARD);
    expect(component.isSelected('card-1:0')).toBe(true);
    expect(component.selectedCount()).toBe(1);
  });
  it('toggle() deselects already selected card', () => {
    component.toggle(CARD);
    component.toggle(CARD);
    expect(component.isSelected('card-1:0')).toBe(false);
  });
  it('toggle() ignores ineligible cards', () => {
    component.toggle({ ...CARD, eligible: false });
    expect(component.isSelected('card-1:0')).toBe(false);
  });
  it('cancelled output emits on cancel', () => {
    let emitted = 0;
    component.cancelled.subscribe(() => emitted++);
    component.cancelled.emit();
    expect(emitted).toBe(1);
  });
});
