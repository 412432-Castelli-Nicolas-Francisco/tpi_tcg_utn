import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DeckDiscardComponent } from './deck-discard.component';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

describe('DeckDiscardComponent', () => {
  let fixture: ComponentFixture<DeckDiscardComponent>;
  let component: DeckDiscardComponent;
  let ref: ComponentRef<DeckDiscardComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DeckDiscardComponent],
      providers: [provideTranslateService()],
    }).compileComponents();

    fixture = TestBed.createComponent(DeckDiscardComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('deckSize defaults to 0', () => { expect(component.deckSize()).toBe(0); });

  it('discardPile defaults to []', () => { expect(component.discardPile()).toEqual([]); });

  it('side defaults to player', () => { expect(component.side()).toBe('player'); });

  it('deckFillRatio() returns 0 when deckSize is 0', () => {
    expect(component.deckFillRatio()).toBe(0);
  });

  it('deckFillRatio() returns 1 when deckSize is 60', () => {
    ref.setInput('deckSize', 60);
    fixture.detectChanges();
    expect(component.deckFillRatio()).toBe(1);
  });

  it('topDiscardUrl() is null when discardPile is empty', () => {
    expect(component.topDiscardUrl()).toBeNull();
  });

  it('topDiscardUrl() returns last item when discardPile has entries', () => {
    ref.setInput('discardPile', ['card-a', 'card-b']);
    fixture.detectChanges();
    expect(component.topDiscardUrl()).toContain('card-b');
  });

  it('resolvedDiscardSize() uses discardPile.length when discardSize is null', () => {
    ref.setInput('discardPile', ['x', 'y', 'z']);
    fixture.detectChanges();
    expect(component.resolvedDiscardSize()).toBe(3);
  });

  it('resolvedDiscardSize() uses discardSize input when provided', () => {
    ref.setInput('discardSize', 10);
    fixture.detectChanges();
    expect(component.resolvedDiscardSize()).toBe(10);
  });
});
