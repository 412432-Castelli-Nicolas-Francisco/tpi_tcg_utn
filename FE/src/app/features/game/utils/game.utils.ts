import { Card } from '../../../shared/models/card.models';
import { ActionType, InPlayPokemonDTO } from '../game-board/game.models';

export type PromptType =
  | 'PICK_OWN_POKEMON'
  | 'PICK_OWN_BENCH'
  | 'PICK_OPPONENT_BENCH'
  | 'BROWSE_DECK'
  | 'BROWSE_DISCARD';

const PICK_OWN_POKEMON_CARDS = ['potion', 'super potion', 'cassius'];
const PICK_OWN_BENCH_CARDS = ['switch'];
const PICK_OPPONENT_BENCH_CARDS = ['pokémon catcher', 'pokemon catcher', 'lysandre'];
const DECK_BROWSER_CARDS = ['evosoda', 'great ball', "professor's letter"];
const DISCARD_BROWSER_CARDS = ['max revive'];

/** Returns the prompt type required before sending a Trainer card action, or null if no prompt needed. */
export function requiredPromptFor(card: Card): PromptType | null {
  const name = (card.name ?? '').toLowerCase();
  if (PICK_OWN_POKEMON_CARDS.includes(name)) return 'PICK_OWN_POKEMON';
  if (PICK_OWN_BENCH_CARDS.includes(name)) return 'PICK_OWN_BENCH';
  if (PICK_OPPONENT_BENCH_CARDS.includes(name)) return 'PICK_OPPONENT_BENCH';
  if (DECK_BROWSER_CARDS.includes(name)) return 'BROWSE_DECK';
  if (DISCARD_BROWSER_CARDS.includes(name)) return 'BROWSE_DISCARD';
  return null;
}

/**
 * Returns true if `target` is a valid selection for a PLAY_ITEM action with `card`.
 * `isActive` indicates whether target is the active Pokemon (vs bench).
 */
export function isEligibleItemTarget(
  card: Card,
  target: InPlayPokemonDTO,
  isActive: boolean
): boolean {
  const name = (card.name ?? '').toLowerCase();
  if (name === 'potion' || name === 'super potion') {
    return target.damage > 0;
  }
  if (name === 'switch') {
    return !isActive;
  }
  return true;
}

function normalizeLabel(value: string): string {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

/** Accent/case-insensitive subtype check (mirrors BE normalization). */
export function hasSubtype(card: Card, subtype: string): boolean {
  const target = normalizeLabel(subtype);
  return (card.subtypes ?? []).some(s => normalizeLabel(s) === target);
}

/** Action types that use pendingTargetAction for own-Pokemon selection. */
export const OWN_TARGET_ACTION_TYPES: ActionType[] = [
  ActionType.ATTACH_ENERGY,
  ActionType.EVOLVE_POKEMON,
  ActionType.PLAY_TOOL,
  ActionType.PLAY_ITEM,
  ActionType.PLAY_SUPPORTER,
];
