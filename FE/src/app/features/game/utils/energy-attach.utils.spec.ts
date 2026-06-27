import { canAttachEnergy } from './energy-attach.utils';
import { EnergyProfile } from '../../../shared/models/card.models';
import { InPlayPokemonDTO } from '../game-board/game.models';

function makeProfile(overrides: Partial<EnergyProfile>): EnergyProfile {
  return {
    kind: 'BASIC', provides: ['Fire'], units: 1,
    attachToAny: false, providesAny: false, onAttachDamage: 0,
    ...overrides,
  };
}

function makePokemon(types: string[], attacks: { cost: string[] }[]): InPlayPokemonDTO {
  return { id: 'p1', types, attacks } as any;
}

describe('canAttachEnergy', () => {
  it('returns true when attachToAny is true', () => {
    const pokemon = makePokemon(['Water'], []);
    expect(canAttachEnergy(makeProfile({ attachToAny: true, provides: ['Fire'] }), pokemon)).toBe(true);
  });

  it('returns true when energy type matches Pokemon type', () => {
    const pokemon = makePokemon(['Fire'], []);
    expect(canAttachEnergy(makeProfile({ provides: ['Fire'] }), pokemon)).toBe(true);
  });

  it('returns true when energy matches specific attack cost', () => {
    const pokemon = makePokemon(['Water'], [{ cost: ['Fire', 'Fire'] }]);
    expect(canAttachEnergy(makeProfile({ provides: ['Fire'] }), pokemon)).toBe(true);
  });

  it('returns true when Pokemon has any Colorless cost', () => {
    const pokemon = makePokemon(['Water'], [{ cost: ['Colorless'] }]);
    expect(canAttachEnergy(makeProfile({ provides: ['Psychic'] }), pokemon)).toBe(true);
  });

  it('returns false when no condition matches', () => {
    const pokemon = makePokemon(['Water'], [{ cost: ['Water'] }]);
    expect(canAttachEnergy(makeProfile({ provides: ['Fire'] }), pokemon)).toBe(false);
  });

  it('returns false when pokemon has no attacks and no matching type', () => {
    const pokemon = makePokemon(['Grass'], []);
    expect(canAttachEnergy(makeProfile({ provides: ['Fire'] }), pokemon)).toBe(false);
  });

  it('is case-insensitive for type matching', () => {
    const pokemon = makePokemon(['fire'], []);
    expect(canAttachEnergy(makeProfile({ provides: ['Fire'] }), pokemon)).toBe(true);
  });
});
