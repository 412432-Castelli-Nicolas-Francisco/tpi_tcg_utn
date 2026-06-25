import { requiredPromptFor, isEligibleItemTarget, hasSubtype } from './game.utils';
import { Card } from '../../../shared/models/card.models';
import { InPlayPokemonDTO } from '../game-board/game.models';

function makeCard(name: string, subtypes?: string[]): Card {
  return {
    id: 'c1', name, supertype: 'Trainer', rarity: 'Common',
    imageSmallUrl: '', imageLargeUrl: '', subtypes,
  };
}

function makePokemon(overrides: Partial<InPlayPokemonDTO> = {}): InPlayPokemonDTO {
  return { id: 'p1', cardId: 'x', name: 'X', hp: 60, damage: 0, types: [], attacks: [], ...overrides } as any;
}

describe('requiredPromptFor', () => {
  it('returns PICK_OWN_POKEMON for Potion', () => {
    expect(requiredPromptFor(makeCard('Potion'))).toBe('PICK_OWN_POKEMON');
  });
  it('returns PICK_OWN_POKEMON for Super Potion', () => {
    expect(requiredPromptFor(makeCard('Super Potion'))).toBe('PICK_OWN_POKEMON');
  });
  it('returns PICK_OWN_BENCH for Switch', () => {
    expect(requiredPromptFor(makeCard('Switch'))).toBe('PICK_OWN_BENCH');
  });
  it('returns PICK_OPPONENT_BENCH for Pokemon Catcher', () => {
    expect(requiredPromptFor(makeCard('Pokemon Catcher'))).toBe('PICK_OPPONENT_BENCH');
  });
  it('returns BROWSE_DECK for Great Ball', () => {
    expect(requiredPromptFor(makeCard('Great Ball'))).toBe('BROWSE_DECK');
  });
  it('returns BROWSE_DISCARD for Max Revive', () => {
    expect(requiredPromptFor(makeCard('Max Revive'))).toBe('BROWSE_DISCARD');
  });
  it('returns null for unknown card', () => {
    expect(requiredPromptFor(makeCard('Fire Energy'))).toBeNull();
  });
});

describe('isEligibleItemTarget', () => {
  it('Potion only eligible when target has damage', () => {
    expect(isEligibleItemTarget(makeCard('Potion'), makePokemon({ damage: 30 }), true)).toBe(true);
    expect(isEligibleItemTarget(makeCard('Potion'), makePokemon({ damage: 0 }), true)).toBe(false);
  });
  it('Switch only eligible for bench (not active)', () => {
    expect(isEligibleItemTarget(makeCard('Switch'), makePokemon(), false)).toBe(true);
    expect(isEligibleItemTarget(makeCard('Switch'), makePokemon(), true)).toBe(false);
  });
  it('unknown card always eligible', () => {
    expect(isEligibleItemTarget(makeCard('Random'), makePokemon(), true)).toBe(true);
  });
});

describe('hasSubtype', () => {
  it('returns true for matching subtype (case insensitive)', () => {
    expect(hasSubtype(makeCard('X', ['Stage 1']), 'stage 1')).toBe(true);
  });
  it('returns true for matching subtype with accents', () => {
    expect(hasSubtype(makeCard('X', ['Básico']), 'Basico')).toBe(true);
  });
  it('returns false when subtype not present', () => {
    expect(hasSubtype(makeCard('X', ['Basic']), 'Stage 1')).toBe(false);
  });
  it('returns false when card has no subtypes', () => {
    expect(hasSubtype(makeCard('X'), 'Basic')).toBe(false);
  });
});
