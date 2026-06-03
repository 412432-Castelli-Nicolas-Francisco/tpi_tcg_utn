import {
  ActionType,
  GameAction,
  GameStateDTO,
  InPlayPokemonDTO,
  PlayerBoardDTO,
} from '../game-board/game.models';
import type { Predictor } from './optimistic-game-store.service';

/**
 * Frente B — Optimistic predictors
 *
 * Each predictor is a pure function over GameStateDTO. The contract:
 *  - input state is treated as immutable (returns a new state).
 *  - output is the FE's best guess of the post-action state.
 *  - need not match the BE exactly; the real STATE_SYNC will overwrite within ~150ms.
 *  - on any uncertainty (missing data, edge case), return the input state unchanged —
 *    the overlay becomes a no-op and the real ack does the heavy lifting.
 */

/** Returns the player board belonging to the acting player, or null. */
function boardOf(state: GameStateDTO, playerId: number): PlayerBoardDTO | null {
  if (state.player1?.userId === playerId) return state.player1;
  if (state.player2?.userId === playerId) return state.player2;
  return null;
}

/**
 * Builds a minimal InPlayPokemonDTO stub. The real Pokémon (with attacks, HP, etc.)
 * arrives ~150ms later in the STATE_SYNC and replaces this. We only fill in what
 * the bench/active components need to render the card image in the slot.
 */
function stubInPlay(cardId: string): InPlayPokemonDTO {
  return {
    instanceId: `optimistic-${cardId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    cardId,
    name: '',
    maxHp: 0,
    currentHp: 0,
    damage: 0,
    types: [],
    weaknesses: [],
    resistances: [],
    retreatCost: 0,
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
  };
}

/**
 * Returns a new state with the actor's board mutated by `update`. Other board
 * (opponent) is shared by reference. Top-level scalars are copied verbatim.
 */
function withActorBoard(
  state: GameStateDTO,
  playerId: number,
  update: (board: PlayerBoardDTO) => PlayerBoardDTO,
): GameStateDTO {
  const isP1 = state.player1?.userId === playerId;
  const isP2 = state.player2?.userId === playerId;
  if (!isP1 && !isP2) return state;
  const nextBoard = update(isP1 ? state.player1 : state.player2);
  return {
    ...state,
    player1: isP1 ? nextBoard : state.player1,
    player2: isP2 ? nextBoard : state.player2,
  };
}

/** Removes one cardId from the actor's hand and decrements handCount. */
function removeFromHand(board: PlayerBoardDTO, cardId: string): PlayerBoardDTO {
  const hand = board.hand ?? [];
  const idx = hand.indexOf(cardId);
  if (idx < 0) return board;
  const nextHand = hand.slice(0, idx).concat(hand.slice(idx + 1));
  return {
    ...board,
    hand: nextHand,
    handCount: Math.max(0, (board.handCount ?? hand.length) - 1),
  };
}

/**
 * PLACE_BENCH — Removes the card from the player's hand and appends a stub
 * InPlayPokemonDTO to the bench so the slot renders the card image instantly.
 */
export function predictPlaceBench(playerId: number, action: GameAction): Predictor {
  const cardId = action.cardId;
  if (!cardId) return (s) => s;
  return (state) =>
    withActorBoard(state, playerId, (board) => {
      const withoutCard = removeFromHand(board, cardId);
      if (withoutCard === board) return board; // card not in hand → don't touch bench
      if ((board.bench?.length ?? 0) >= 5) return withoutCard; // bench full → just remove from hand
      return {
        ...withoutCard,
        bench: [...(withoutCard.bench ?? []), stubInPlay(cardId)],
      };
    });
}

/**
 * PLACE_ACTIVE — Same as PLACE_BENCH but assigns the new Pokémon to the active
 * slot. Only applies during SETUP (when active is null); outside SETUP the rule
 * differs and we let the real state arrive instead of guessing.
 */
export function predictPlaceActive(playerId: number, action: GameAction): Predictor {
  const cardId = action.cardId;
  if (!cardId) return (s) => s;
  return (state) =>
    withActorBoard(state, playerId, (board) => {
      if (board.active !== null) return board; // already has an active → defer to BE
      const withoutCard = removeFromHand(board, cardId);
      if (withoutCard === board) return board;
      return { ...withoutCard, active: stubInPlay(cardId) };
    });
}

/**
 * Returns a predictor for the given action, or null if no predictor applies.
 * Only the safest, highest-frequency actions are predicted in Phase 1.
 */
export function predictorFor(playerId: number, action: GameAction): Predictor | null {
  switch (action.type) {
    case ActionType.PLACE_BENCH:
      return predictPlaceBench(playerId, action);
    case ActionType.PLACE_ACTIVE:
      return predictPlaceActive(playerId, action);
    default:
      return null;
  }
}
