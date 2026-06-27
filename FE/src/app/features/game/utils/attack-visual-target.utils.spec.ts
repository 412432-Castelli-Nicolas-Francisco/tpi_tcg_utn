import { AttackDefinition } from '../game-board/game.models';
import { isEffectOnlyMove } from './attack-visual-target.utils';

function attack(overrides: Partial<AttackDefinition>): AttackDefinition {
  return { name: '', cost: [], convertedEnergyCost: 0, baseDamage: 0, damageType: 'NONE', text: '', ...overrides };
}

describe('isEffectOnlyMove', () => {
  it('classifies Geomancy as an own-side effect without an opponent hit', () => {
    const geomancy = attack({
      name: 'Geomancy',
      text: 'Choose 2 of your Benched Pokémon. For each of those Pokémon, search your deck for a Fairy Energy card and attach it to that Pokémon. Shuffle your deck afterward.',
    });

    expect(isEffectOnlyMove(geomancy)).toBeTrue();
  });

  it('does not classify a damaging attack as effect-only', () => {
    expect(isEffectOnlyMove(attack({ name: 'Y Cyclone', baseDamage: 90, damageType: 'FIXED' }))).toBeFalse();
  });
});
