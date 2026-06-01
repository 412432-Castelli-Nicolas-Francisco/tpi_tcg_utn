import { EnergyProfile } from '../../../shared/models/card.models';
import { InPlayPokemonDTO } from '../game-board/game.models';

const COLORLESS = 'Colorless';

/**
 * Returns true when an energy card with the given profile can be attached to the target Pokemon.
 * Mirrors the server-side MainPhaseState.canAttachEnergy() logic exactly.
 *
 * Rules (any condition is sufficient):
 * 1. attachToAny — always allowed (DCE, Rainbow)
 * 2. Energy type intersects Pokemon types
 * 3. Energy type matches a specific (non-Colorless) cost in any of the Pokemon's attacks
 * 4. Pokemon has at least one Colorless cost in any attack — any basic energy can pay it
 */
export function canAttachEnergy(
  profile: EnergyProfile,
  target: InPlayPokemonDTO
): boolean {
  if (profile.attachToAny) {
    return true;
  }

  const targetTypes = target.types ?? [];
  const allAttacks = target.attacks ?? [];

  // Condition 2: type match with Pokemon types
  for (const provided of profile.provides) {
    if (targetTypes.some((t) => t.toLowerCase() === provided.toLowerCase())) {
      return true;
    }
  }

  const allCosts = allAttacks.flatMap((atk) => atk.cost ?? []);
  const specificCosts = allCosts.filter(
    (c) => c.toLowerCase() !== COLORLESS.toLowerCase()
  );

  // Condition 3: energy type matches a specific (non-Colorless) attack cost
  for (const provided of profile.provides) {
    if (
      specificCosts.some((c) => c.toLowerCase() === provided.toLowerCase())
    ) {
      return true;
    }
  }

  // Condition 4: Pokemon has any Colorless cost — any basic energy may pay it
  const hasColorlessCost = allCosts.some(
    (c) => c.toLowerCase() === COLORLESS.toLowerCase()
  );
  return hasColorlessCost;
}
