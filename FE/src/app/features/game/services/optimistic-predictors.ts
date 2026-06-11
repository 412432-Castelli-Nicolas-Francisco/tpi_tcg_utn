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
 * ATTACH_ENERGY — Removes the energy card from the actor's hand, appends it to
 * the target Pokémon's attachedEnergies, and flips energyAttachedThisTurn so the
 * UI immediately reflects the once-per-turn restriction.
 *
 * Note: activeEnergySummaries is a derived field computed in the BE; we leave it
 * stale until STATE_SYNC overwrites it (~150ms). The brief mismatch is the price
 * we pay for an instant feel; recalculating it in the FE would couple us to the
 * energy-profile lookup that lives behind the API.
 */
export function predictAttachEnergy(playerId: number, action: GameAction): Predictor {
  const cardId = action.cardId;
  const targetId = action.targetPokemonId;
  if (!cardId || !targetId) return (s) => s;

  return (state) => {
    if (state.energyAttachedThisTurn) return state;
    const board = boardOf(state, playerId);
    if (!board) return state;
    if (!(board.hand ?? []).includes(cardId)) return state;

    const isActiveTarget = board.active?.instanceId === targetId;
    const benchTargetIdx = (board.bench ?? []).findIndex(p => p.instanceId === targetId);
    if (!isActiveTarget && benchTargetIdx < 0) return state;

    const next = withActorBoard(state, playerId, (b) => {
      const withoutCard = removeFromHand(b, cardId);
      if (withoutCard === b) return b;

      if (isActiveTarget && b.active) {
        const newActive: InPlayPokemonDTO = {
          ...b.active,
          attachedEnergies: [...b.active.attachedEnergies, cardId],
        };
        return { ...withoutCard, active: newActive };
      }

      const newBench = b.bench.map((p, i) =>
        i === benchTargetIdx
          ? { ...p, attachedEnergies: [...p.attachedEnergies, cardId] }
          : p,
      );
      return { ...withoutCard, bench: newBench };
    });

    if (next === state) return state;
    return { ...next, energyAttachedThisTurn: true };
  };
}

/**
 * RETREAT — Swap the active Pokémon with a target bench Pokémon, discarding the
 * energies whose indices the user picked to pay the retreat cost. Flips
 * retreatedThisTurn so the once-per-turn restriction shows immediately.
 *
 * Guards (any failure → return state unchanged, BE will reject and STATE_SYNC fixes):
 *   - retreatedThisTurn must be false
 *   - actor must have an active and a target bench Pokémon
 *   - energyIndices.length must cover the active's retreatCost
 *
 * activeEnergySummaries (derived in BE) stays stale ~150ms until STATE_SYNC,
 * same trade-off as ATTACH_ENERGY.
 */
export function predictRetreat(playerId: number, action: GameAction): Predictor {
  const targetId = action.targetPokemonId;
  const energyIndices = (action.extra?.['energyIndices'] as number[] | undefined) ?? [];
  if (!targetId) return (s) => s;

  return (state) => {
    if (state.retreatedThisTurn) return state;
    const board = boardOf(state, playerId);
    if (!board?.active) return state;
    if (energyIndices.length < board.active.retreatCost) return state;
    const benchIdx = (board.bench ?? []).findIndex(p => p.instanceId === targetId);
    if (benchIdx < 0) return state;

    const next = withActorBoard(state, playerId, (b) => {
      const current = b.active!;
      const energies = current.attachedEnergies ?? [];
      const idxSet = new Set(energyIndices);
      const discarded = energies.filter((_, i) => idxSet.has(i));
      const remaining = energies.filter((_, i) => !idxSet.has(i));

      const retreatedToBench: InPlayPokemonDTO = {
        ...current,
        attachedEnergies: remaining,
      };
      const newActive = b.bench[benchIdx];
      const newBench = b.bench.map((p, i) => (i === benchIdx ? retreatedToBench : p));
      const newDiscard = [...(b.discardPile ?? []), ...discarded];

      return {
        ...b,
        active: newActive,
        bench: newBench,
        discardPile: newDiscard,
      };
    });

    if (next === state) return state;
    return { ...next, retreatedThisTurn: true };
  };
}

/**
 * EVOLVE_POKEMON — Conservative predictor: only removes the evolution card from
 * the actor's hand. The target slot is NOT touched; the new Pokémon's stats
 * (HP, attacks, abilities, types) depend on a card-lookup that lives in the BE,
 * so guessing them here risks transient inconsistency. The visible transition
 * is masked by a GSAP overlay (EvolutionOverlayService) that builds up while
 * the BE round-trip is in flight; the STATE_SYNC (~150ms) brings the hydrated
 * Pokémon and we reveal it cleanly underneath the flash.
 */
export function predictEvolvePokemon(playerId: number, action: GameAction): Predictor {
  const cardId = action.cardId;
  if (!cardId) return (s) => s;
  return (state) =>
    withActorBoard(state, playerId, (board) => removeFromHand(board, cardId));
}

/**
 * PLAY_TOOL — Attaches a Pokémon Tool from the actor's hand to a target in-play
 * Pokémon (active or bench). Guards: card in hand, target exists and is the
 * actor's, target has no tool already equipped (one-tool-per-Pokémon rule).
 */
export function predictPlayTool(playerId: number, action: GameAction): Predictor {
  const cardId = action.cardId;
  const targetId = action.targetPokemonId;
  if (!cardId || !targetId) return (s) => s;

  return (state) => {
    const board = boardOf(state, playerId);
    if (!board) return state;
    if (!(board.hand ?? []).includes(cardId)) return state;

    const isActiveTarget = board.active?.instanceId === targetId;
    const benchTargetIdx = (board.bench ?? []).findIndex(p => p.instanceId === targetId);
    if (!isActiveTarget && benchTargetIdx < 0) return state;

    const target = isActiveTarget ? board.active! : board.bench[benchTargetIdx];
    if (target.attachedTool !== null) return state;

    return withActorBoard(state, playerId, (b) => {
      const withoutCard = removeFromHand(b, cardId);
      if (withoutCard === b) return b;

      if (isActiveTarget && b.active) {
        const newActive: InPlayPokemonDTO = { ...b.active, attachedTool: cardId };
        return { ...withoutCard, active: newActive };
      }
      const newBench = b.bench.map((p, i) =>
        i === benchTargetIdx ? { ...p, attachedTool: cardId } : p,
      );
      return { ...withoutCard, bench: newBench };
    });
  };
}

/**
 * PLAY_STADIUM — Removes the stadium card from the actor's hand and sets it as
 * the active stadium (replacing any existing one — discard handling of the old
 * stadium card lives in the BE and reconciles via STATE_SYNC). The owner is the
 * actor.
 */
export function predictPlayStadium(playerId: number, action: GameAction): Predictor {
  const cardId = action.cardId;
  if (!cardId) return (s) => s;

  return (state) => {
    const board = boardOf(state, playerId);
    if (!board) return state;
    if (!(board.hand ?? []).includes(cardId)) return state;

    const next = withActorBoard(state, playerId, (b) => removeFromHand(b, cardId));
    if (next === state) return state;

    return {
      ...next,
      activeStadiumCardId: cardId,
      activeStadiumOwnerId: playerId,
    };
  };
}

/**
 * END_TURN — Predicts only the deterministic half of ending a turn: flips
 * currentTurnPlayerId to the opponent, increments turnNumber, and resets the
 * once-per-turn flags. The opponent's draw (CARD_DRAWN) is not predicted —
 * only the BE knows which card came off the top of the deck. The new turn's
 * turnStartedAt is also left to the BE; the timer briefly shows the old start
 * (~150ms) and snaps when STATE_SYNC arrives.
 */
export function predictEndTurn(playerId: number, _action: GameAction): Predictor {
  return (state) => {
    // Defensive: only predict if the actor is actually the current player.
    if (state.currentTurnPlayerId !== playerId) return state;

    const isP1 = state.player1?.userId === playerId;
    const opponentId = isP1 ? state.player2?.userId : state.player1?.userId;
    if (opponentId === undefined || opponentId === null) return state;

    return {
      ...state,
      currentTurnPlayerId: opponentId,
      turnNumber: state.turnNumber + 1,
      energyAttachedThisTurn: false,
      supporterPlayedThisTurn: false,
      retreatedThisTurn: false,
    };
  };
}

/**
 * TAKE_PRIZE — Decrements prizesCount and bumps handCount so the pile shrinks
 * and the hand chip ticks up immediately. The actual cardId of the prize is
 * unknown to the FE (prizes are face-down, the BE picks the next one), so we
 * do NOT touch the hand array — STATE_SYNC fills it in ~150ms later. The
 * existing prize-flight animation reads the prizes anchor rect, which is
 * unaffected by the count change.
 *
 * Awaiting flags (awaitingPrize, awaitingPrizePlayerId) are left to the BE
 * because multi-prize KOs (Pokémon-EX = 2 prizes) keep awaitingPrize true
 * across multiple TAKE_PRIZE actions; predicting their reset risks unlocking
 * controls prematurely.
 */
export function predictTakePrize(playerId: number, _action: GameAction): Predictor {
  return (state) => {
    const board = boardOf(state, playerId);
    if (!board) return state;
    if ((board.prizesCount ?? 0) <= 0) return state;
    return withActorBoard(state, playerId, (b) => ({
      ...b,
      prizesCount: Math.max(0, b.prizesCount - 1),
      handCount: (b.handCount ?? 0) + 1,
    }));
  };
}

/**
 * REPLACE_ACTIVE_AFTER_KO — Promotes a target bench Pokémon to active after the
 * previous active was KO'd. Guards: actor must own the awaiting-replacement
 * state, active must be null, target must be in the bench. Clears
 * awaitingReplacement + awaitingReplacementPlayerId so the highlight ring and
 * "pick a replacement" prompt vanish instantly.
 *
 * activeEnergySummaries (BE-derived) stays stale ~150ms until STATE_SYNC.
 */
export function predictReplaceActiveAfterKO(playerId: number, action: GameAction): Predictor {
  const targetId = action.targetPokemonId;
  if (!targetId) return (s) => s;

  return (state) => {
    if (!state.awaitingReplacement) return state;
    if (state.awaitingReplacementPlayerId !== playerId) return state;

    const board = boardOf(state, playerId);
    if (!board) return state;
    if (board.active !== null) return state;

    const benchIdx = (board.bench ?? []).findIndex(p => p.instanceId === targetId);
    if (benchIdx < 0) return state;

    const next = withActorBoard(state, playerId, (b) => {
      const newActive = b.bench[benchIdx];
      const newBench = b.bench.filter((_, i) => i !== benchIdx);
      return { ...b, active: newActive, bench: newBench };
    });

    if (next === state) return state;
    return {
      ...next,
      awaitingReplacement: false,
      awaitingReplacementPlayerId: null,
    };
  };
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
    case ActionType.ATTACH_ENERGY:
      return predictAttachEnergy(playerId, action);
    case ActionType.RETREAT:
      return predictRetreat(playerId, action);
    case ActionType.EVOLVE_POKEMON:
      return predictEvolvePokemon(playerId, action);
    case ActionType.PLAY_TOOL:
      return predictPlayTool(playerId, action);
    case ActionType.PLAY_STADIUM:
      return predictPlayStadium(playerId, action);
    case ActionType.END_TURN:
      return predictEndTurn(playerId, action);
    case ActionType.TAKE_PRIZE:
      return predictTakePrize(playerId, action);
    case ActionType.REPLACE_ACTIVE_AFTER_KO:
      return predictReplaceActiveAfterKO(playerId, action);
    default:
      return null;
  }
}
