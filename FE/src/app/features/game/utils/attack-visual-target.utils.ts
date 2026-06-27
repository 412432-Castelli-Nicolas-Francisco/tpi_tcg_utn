import { AttackDefinition } from '../game-board/game.models';

/** True when a zero-damage move resolves as an effect and must not visually hit the opponent. */
export function isEffectOnlyMove(attack: AttackDefinition | null | undefined): boolean {
  if (!attack || (attack.baseDamage ?? 0) > 0) return false;
  const text = (attack.text ?? '').toLowerCase().trim();

  const selfHeal = /from this pok[eé]mon/.test(text) && /heal/.test(text);
  const attachFromDiscard = /attach .*from your discard pile.*to your benched pok[eé]mon/.test(text);
  const geomancyStyleAttach = /choose \d+ of your benched pok[eé]mon/.test(text)
    && /search your deck for .* energy/.test(text)
    && /attach it to that pok[eé]mon/.test(text);
  const ownHeal = /heal \d+ damage from 1 of your(?: benched)? pok[eé]mon/.test(text);
  const searchDeck = /search your deck for a? ?\w+ pok[eé]mon/.test(text);
  const forceOpponentSwap = /switch 1 of your opponent's benched pok[eé]mon/.test(text);
  const drawCards = /^draw \w+ cards?\.?$/.test(text);

  return selfHeal || attachFromDiscard || geomancyStyleAttach || ownHeal
    || searchDeck || forceOpponentSwap || drawCards;
}
