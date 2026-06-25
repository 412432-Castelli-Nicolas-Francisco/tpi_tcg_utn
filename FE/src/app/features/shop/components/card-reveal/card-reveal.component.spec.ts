import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardRevealComponent } from './card-reveal.component';
import { RarityService } from '../../services/rarity.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';
const CARD = {
  cardId: 'xy1-1', name: 'Pikachu', rarity: 'Common',
  imageSmallUrl: '', imageLargeUrl: '', supertype: 'Pokémon',
};

describe('CardRevealComponent', () => {
  let fixture: ComponentFixture<CardRevealComponent>;
  let component: CardRevealComponent;
  let ref: ComponentRef<CardRevealComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardRevealComponent],
      providers: [
        provideTranslateService(),
        RarityService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CardRevealComponent);
    ref = fixture.componentRef;
    ref.setInput('card', CARD);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });
  it('isEpic defaults to false', () => { expect(component.isEpic()).toBe(false); });
  it('flipped defaults to false', () => { expect(component.flipped()).toBe(false); });
  it('particles starts empty', () => { expect(component.particles()).toEqual([]); });
  it('card() returns the input', () => { expect((component.card() as any).cardId).toBe('xy1-1'); });
  it('flip output emits', () => {
    let emitted = 0;
    component.flip.subscribe(() => emitted++);
    component.flip.emit();
    expect(emitted).toBe(1);
  });
});
