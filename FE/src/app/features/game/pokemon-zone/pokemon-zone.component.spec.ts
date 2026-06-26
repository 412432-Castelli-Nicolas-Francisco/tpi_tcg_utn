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

  // ── ramas adicionales ──────────────────────────────────────────────────────

  it('hpColor() returns amber for 25-50% health', () => {
    expect(component.hpColor(makePokemon({ maxHp: 100, currentHp: 40 }))).toBe('#f59e0b');
  });

  it('statusColor() returns color for POISONED', () => {
    expect(component.statusColor(StatusCondition.POISONED)).toBe('#a855f7');
  });

  it('statusColor() returns color for BURNED', () => {
    expect(component.statusColor(StatusCondition.BURNED)).toBe('#f97316');
  });

  it('statusColor() returns color for PARALYZED', () => {
    expect(component.statusColor(StatusCondition.PARALYZED)).toBe('#eab308');
  });

  it('statusColor() returns color for ASLEEP', () => {
    expect(component.statusColor(StatusCondition.ASLEEP)).toBe('#6366f1');
  });

  it('statusColor() returns color for CONFUSED', () => {
    expect(component.statusColor(StatusCondition.CONFUSED)).toBe('#ec4899');
  });

  it('statusLabel() returns PSN for POISONED', () => {
    expect(component.statusLabel(StatusCondition.POISONED)).toBe('PSN');
  });

  it('statusLabel() returns BRN for BURNED', () => {
    expect(component.statusLabel(StatusCondition.BURNED)).toBe('BRN');
  });

  it('statusLabel() returns PAR for PARALYZED', () => {
    expect(component.statusLabel(StatusCondition.PARALYZED)).toBe('PAR');
  });

  it('statusLabel() returns SLP for ASLEEP', () => {
    expect(component.statusLabel(StatusCondition.ASLEEP)).toBe('SLP');
  });

  it('statusLabel() returns CNF for CONFUSED', () => {
    expect(component.statusLabel(StatusCondition.CONFUSED)).toBe('CNF');
  });

  it('hasActivatableAbility() is false when no pokemon', () => {
    ref.setInput('pokemon', null);
    fixture.detectChanges();
    expect((component as any).hasActivatableAbility()).toBeFalse();
  });

  it('hasActivatableAbility() is false when no activated abilities', () => {
    ref.setInput('pokemon', makePokemon({
      abilities: [{ name: 'Blaze', activated: false, description: '' } as any],
    }));
    fixture.detectChanges();
    expect((component as any).hasActivatableAbility()).toBeFalse();
  });

  it('hasActivatableAbility() is true when activated ability exists and not used', () => {
    ref.setInput('pokemon', makePokemon({
      abilities: [{ name: 'Blaze', activated: true, description: '' } as any],
      abilitiesUsedThisTurn: [],
    }));
    fixture.detectChanges();
    expect((component as any).hasActivatableAbility()).toBeTrue();
  });

  it('hasActivatableAbility() is false when activated ability already used', () => {
    ref.setInput('pokemon', makePokemon({
      abilities: [{ name: 'Blaze', activated: true, description: '' } as any],
      abilitiesUsedThisTurn: ['Blaze'],
    }));
    fixture.detectChanges();
    expect((component as any).hasActivatableAbility()).toBeFalse();
  });
});
