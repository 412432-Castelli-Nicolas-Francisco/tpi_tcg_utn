import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardRevealComponent } from './card-reveal.component';
import { RarityService } from '../../services/rarity.service';
import { provideTranslateService } from '@ngx-translate/core';
import { ComponentRef } from '@angular/core';

const CARD = {
  id: 'xy1-1', name: 'Pikachu', emoji: '⚡', type: 'Lightning', typeIcon: '⚡',
  rarity: 'Common', hp: 60, isNew: false, imageUrl: '',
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
    ref.setInput('faceA', CARD);
    ref.setInput('faceB', CARD);
    ref.setInput('rotation', 0);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('rotation input defaults to 0', () => {
    expect(component.rotation()).toBe(0);
  });

  it('faceA input returns the card', () => {
    expect(component.faceA()?.id).toBe('xy1-1');
  });

  it('faceB input returns the card', () => {
    expect(component.faceB()?.id).toBe('xy1-1');
  });

  it('glowFor returns a string for a known rarity', () => {
    expect(typeof component.glowFor(CARD)).toBe('string');
  });

  it('glowFor returns fallback color for null', () => {
    expect(component.glowFor(null)).toBe('rgba(201, 162, 39, 0.25)');
  });

  it('flip output emits when onFlip is called', () => {
    let emitted = 0;
    component.flip.subscribe(() => emitted++);
    component.onFlip();
    expect(emitted).toBe(1);
  });
});
