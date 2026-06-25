import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PokemonZoneComponent } from './pokemon-zone.component';
import { InPlayPokemonDTO, StatusCondition } from '../game-board/game.models';
import { ComponentRef } from '@angular/core';

function makePokemon(overrides: Partial<InPlayPokemonDTO> = {}): InPlayPokemonDTO {
  return {
    instanceId: 'p-inst',
    cardId: 'pikachu-1',
    name: 'Pikachu',
    maxHp: 60,
    currentHp: 60,
    damage: 0,
    types: ['Lightning'],
    weaknesses: [],
    resistances: [],
    retreatCost: 1,
    attacks: [],
    abilities: [],
    abilitiesUsedThisTurn: [],
    attachedEnergies: [],
    attachedTool: null,
    statusConditions: [],
    turnsInPlay: 0,
    evolvedThisTurn: false,
    ex: false,
    mega: false,
    ...overrides,
  } as unknown as InPlayPokemonDTO;
}

describe('PokemonZoneComponent', () => {
  let fixture: ComponentFixture<PokemonZoneComponent>;
  let component: PokemonZoneComponent;
  let ref: ComponentRef<PokemonZoneComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PokemonZoneComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(PokemonZoneComponent);
    ref = fixture.componentRef;
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should be created', () => { expect(component).toBeTruthy(); });

  it('pokemon() defaults to null', () => {
    expect(component.pokemon()).toBeNull();
  });

  it('hpPercent() returns 0 for maxHp 0', () => {
    expect(component.hpPercent(makePokemon({ maxHp: 0, currentHp: 0 }))).toBe(0);
  });

  it('hpPercent() returns 100 when full health', () => {
    expect(component.hpPercent(makePokemon({ maxHp: 100, currentHp: 100 }))).toBe(100);
  });

  it('hpPercent() clamps to 0 when HP is negative', () => {
    expect(component.hpPercent(makePokemon({ maxHp: 60, currentHp: -10 }))).toBe(0);
  });

  it('hpColor() returns green for full health', () => {
    expect(component.hpColor(makePokemon({ maxHp: 100, currentHp: 80 }))).toBe('#22c55e');
  });

  it('hpColor() returns red for low health', () => {
    expect(component.hpColor(makePokemon({ maxHp: 100, currentHp: 10 }))).toBe('#ef4444');
  });

  it('cardImageUrl() uses imageSmallUrl if present', () => {
    const p = makePokemon({ imageSmallUrl: '/img/pika.png' } as any);
    expect(component.cardImageUrl(p)).toBe('/img/pika.png');
  });

  it('cardImageUrl() falls back to API url when no imageSmallUrl', () => {
    const p = makePokemon({ cardId: 'pika-1' });
    expect(component.cardImageUrl(p)).toBe('/api/cards/pika-1/image/small');
  });

  it('onContextMenu() emits zoomRequested', () => {
    const emitted: string[] = [];
    component.zoomRequested.subscribe((id: string) => emitted.push(id));
    const mockEvent = { preventDefault: () => {}, stopPropagation: () => {} } as MouseEvent;
    component.onContextMenu(mockEvent, 'pika-card');
    expect(emitted).toContain('pika-card');
  });

  it('imageError starts false', () => {
    expect(component.imageError()).toBe(false);
  });
});
