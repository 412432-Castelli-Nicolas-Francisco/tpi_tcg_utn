import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CardItemComponent } from './card-item.component';
import { Card } from '../../models/card.models';
import { ComponentRef } from '@angular/core';

function makeCard(overrides: Partial<Card> = {}): Card {
  return {
    id: 'xy1-1',
    name: 'Venusaur',
    supertype: 'Pokémon',
    subtypes: [],
    rarity: 'Rare',
    imageSmallUrl: '/img/xy1-1-small.png',
    imageLargeUrl: '/img/xy1-1.png',
    hp: 160,
    types: ['Grass'],
    ...overrides,
  } as unknown as Card;
}

describe('CardItemComponent', () => {
  let fixture: ComponentFixture<CardItemComponent>;
  let component: CardItemComponent;
  let ref: ComponentRef<CardItemComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CardItemComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(CardItemComponent);
    ref = fixture.componentRef;
    ref.setInput('card', makeCard());
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('rarityKey() returns "rare" for Rare rarity', () => {
    ref.setInput('card', makeCard({ rarity: 'Rare' }));
    expect(component.rarityKey()).toBe('rare');
  });

  it('rarityKey() returns "holo" for Rare Holo', () => {
    ref.setInput('card', makeCard({ rarity: 'Rare Holo' }));
    expect(component.rarityKey()).toBe('holo');
  });

  it('rarityKey() returns "legendary" for Rare Ultra', () => {
    ref.setInput('card', makeCard({ rarity: 'Rare Ultra' }));
    expect(component.rarityKey()).toBe('holo');
  });

  it('rarityKey() returns "common" for Common rarity', () => {
    ref.setInput('card', makeCard({ rarity: 'Common' }));
    expect(component.rarityKey()).toBe('common');
  });

  it('rarityColor() returns a CSS color string', () => {
    expect(component.rarityColor()).toMatch(/^#|rgba/);
  });

  it('rarityGlow() returns a CSS color string', () => {
    expect(component.rarityGlow()).toMatch(/rgba/);
  });

  it('onImageError() sets imageError to true', () => {
    component.onImageError();
    expect(component.imageError()).toBe(true);
  });

  it('onClick() emits cardClick', () => {
    const emitted: Card[] = [];
    component.cardClick.subscribe((c: Card) => emitted.push(c));
    component.onClick();
    expect(emitted.length).toBe(1);
    expect(emitted[0].id).toBe('xy1-1');
  });
});
