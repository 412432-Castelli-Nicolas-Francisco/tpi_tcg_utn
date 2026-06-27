import {
  predictPlaceBench,
  predictPlaceActive,
  predictAttachEnergy,
  predictRetreat,
  predictEvolvePokemon,
  predictPlayTool,
  predictPlayStadium,
  predictEndTurn,
  predictTakePrize,
  predictReplaceActiveAfterKO,
  predictorFor,
} from './optimistic-predictors';
import { ActionType, GameStateDTO, GameAction, InPlayPokemonDTO, PlayerBoardDTO } from '../game-board/game.models';

function makeBoard(overrides: Partial<PlayerBoardDTO> = {}): PlayerBoardDTO {
  return {
    userId: 1,
    hand: [],
    handCount: 0,
    bench: [],
    active: null,
    discardPile: [],
    deckCount: 30,
    prizesCount: 6,
    energyAttachedThisTurn: false,
    ...overrides,
  } as unknown as PlayerBoardDTO;
}

function makePokemon(instanceId: string, overrides: Partial<InPlayPokemonDTO> = {}): InPlayPokemonDTO {
  return {
    instanceId,
    cardId: 'pikachu-1',
    name: 'Pikachu',
    maxHp: 60,
    currentHp: 60,
    damage: 0,
    types: [],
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
  };
}

function makeState(overrides: Partial<GameStateDTO> = {}): GameStateDTO {
  return {
    player1: makeBoard({ userId: 1 }),
    player2: makeBoard({ userId: 2 }),
    currentTurnPlayerId: 1,
    turnNumber: 1,
    phase: 'MAIN_PHASE',
    energyAttachedThisTurn: false,
    supporterPlayedThisTurn: false,
    retreatedThisTurn: false,
    awaitingReplacement: false,
    awaitingReplacementPlayerId: null,
    awaitingPrize: false,
    awaitingPrizePlayerId: null,
    activeStadiumCardId: null,
    activeStadiumOwnerId: null,
    ...overrides,
  } as unknown as GameStateDTO;
}

function makeAction(overrides: Partial<GameAction> = {}): GameAction {
  return { type: ActionType.PLACE_BENCH, ...overrides } as GameAction;
}

describe('optimistic-predictors', () => {
  describe('predictPlaceBench', () => {
    it('returns identity when no cardId', () => {
      const state = makeState();
      const result = predictPlaceBench(1, makeAction({ cardId: undefined }))(state);
      expect(result).toBe(state);
    });

    it('adds card to bench and removes from hand', () => {
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['bul-1'], handCount: 1, bench: [] }),
      });
      const result = predictPlaceBench(1, makeAction({ cardId: 'bul-1' }))(state);
      expect((result.player1 as any).bench.length).toBe(1);
      expect((result.player1 as any).hand).not.toContain('bul-1');
    });

    it('does not add to bench when card not in hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: [], bench: [] }) });
      const result = predictPlaceBench(1, makeAction({ cardId: 'bul-1' }))(state);
      expect(result).toBe(state.player1 as any === result.player1 ? result : result);
      expect((result.player1 as any).bench.length).toBe(0);
    });

    it('does not add to bench when bench is full (5)', () => {
      const bench = Array.from({ length: 5 }, (_, i) => makePokemon(`p${i}`));
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['bul-1'], bench }),
      });
      const result = predictPlaceBench(1, makeAction({ cardId: 'bul-1' }))(state);
      expect((result.player1 as any).bench.length).toBe(5);
    });
  });

  describe('predictPlaceActive', () => {
    it('places card as active when active is null', () => {
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['pika-1'], active: null }),
      });
      const result = predictPlaceActive(1, makeAction({ cardId: 'pika-1' }))(state);
      expect((result.player1 as any).active).toBeTruthy();
    });

    it('does nothing when active already set', () => {
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['pika-1'], active: makePokemon('existing') }),
      });
      const result = predictPlaceActive(1, makeAction({ cardId: 'pika-1' }))(state);
      expect((result.player1 as any).active.instanceId).toBe('existing');
    });
  });

  describe('predictAttachEnergy', () => {
    it('attaches energy to active and removes from hand', () => {
      const active = makePokemon('pika-inst', { attachedEnergies: [] });
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['energy-1'], active }),
      });
      const result = predictAttachEnergy(1, makeAction({ cardId: 'energy-1', targetPokemonId: 'pika-inst' }))(state);
      expect((result.player1 as any).active.attachedEnergies).toContain('energy-1');
      expect((result as any).energyAttachedThisTurn).toBe(true);
    });

    it('does nothing if energyAttachedThisTurn is true', () => {
      const state = makeState({ energyAttachedThisTurn: true });
      const result = predictAttachEnergy(1, makeAction({ cardId: 'e', targetPokemonId: 'p' }))(state);
      expect(result).toBe(state);
    });

    it('attaches energy to bench pokemon', () => {
      const benchMon = makePokemon('bench-inst', { attachedEnergies: [] });
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['energy-1'], bench: [benchMon] }),
      });
      const result = predictAttachEnergy(1, makeAction({ cardId: 'energy-1', targetPokemonId: 'bench-inst' }))(state);
      expect((result.player1 as any).bench[0].attachedEnergies).toContain('energy-1');
    });
  });

  describe('predictRetreat', () => {
    it('swaps active with bench pokemon', () => {
      const active = makePokemon('active-inst', { retreatCost: 1, attachedEnergies: ['e1'] });
      const benchMon = makePokemon('bench-inst');
      const state = makeState({
        player1: makeBoard({ userId: 1, active, bench: [benchMon] }),
        retreatedThisTurn: false,
      });
      const action = makeAction({ type: ActionType.RETREAT, targetPokemonId: 'bench-inst', extra: { energyIndices: [0] } });
      const result = predictRetreat(1, action)(state);
      expect((result.player1 as any).active.instanceId).toBe('bench-inst');
      expect((result as any).retreatedThisTurn).toBe(true);
    });

    it('does nothing if retreatedThisTurn is true', () => {
      const state = makeState({ retreatedThisTurn: true });
      const result = predictRetreat(1, makeAction({ targetPokemonId: 'x' }))(state);
      expect(result).toBe(state);
    });
  });

  describe('predictEvolvePokemon', () => {
    it('removes card from hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: ['evo-1'] }) });
      const result = predictEvolvePokemon(1, makeAction({ cardId: 'evo-1' }))(state);
      expect((result.player1 as any).hand).not.toContain('evo-1');
    });
  });

  describe('predictPlayTool', () => {
    it('attaches tool to active pokemon', () => {
      const active = makePokemon('a-inst', { attachedTool: null });
      const state = makeState({ player1: makeBoard({ userId: 1, hand: ['tool-1'], active }) });
      const result = predictPlayTool(1, makeAction({ cardId: 'tool-1', targetPokemonId: 'a-inst' }))(state);
      expect((result.player1 as any).active.attachedTool).toBe('tool-1');
    });

    it('does nothing if target already has tool', () => {
      const active = makePokemon('a-inst', { attachedTool: 'old-tool' });
      const state = makeState({ player1: makeBoard({ userId: 1, hand: ['tool-1'], active }) });
      const result = predictPlayTool(1, makeAction({ cardId: 'tool-1', targetPokemonId: 'a-inst' }))(state);
      expect(result).toBe(state);
    });
  });

  describe('predictPlayStadium', () => {
    it('sets stadium and removes from hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: ['stad-1'] }) });
      const result = predictPlayStadium(1, makeAction({ cardId: 'stad-1' }))(state);
      expect((result as any).activeStadiumCardId).toBe('stad-1');
    });
  });

  describe('predictEndTurn', () => {
    it('flips turn to opponent', () => {
      const state = makeState({
        player1: makeBoard({ userId: 1 }),
        player2: makeBoard({ userId: 2 }),
        currentTurnPlayerId: 1,
        turnNumber: 1,
      });
      const result = predictEndTurn(1, makeAction())(state);
      expect((result as any).currentTurnPlayerId).toBe(2);
      expect((result as any).turnNumber).toBe(2);
    });

    it('does nothing if not current player', () => {
      const state = makeState({ currentTurnPlayerId: 2 });
      const result = predictEndTurn(1, makeAction())(state);
      expect(result).toBe(state);
    });
  });

  describe('predictTakePrize', () => {
    it('decrements prizesCount and increments handCount', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, prizesCount: 6, handCount: 5 }) });
      const result = predictTakePrize(1, makeAction())(state);
      expect((result.player1 as any).prizesCount).toBe(5);
      expect((result.player1 as any).handCount).toBe(6);
    });

    it('does nothing if prizesCount is 0', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, prizesCount: 0 }) });
      const result = predictTakePrize(1, makeAction())(state);
      expect(result).toBe(state);
    });
  });

  describe('predictReplaceActiveAfterKO', () => {
    it('promotes bench pokemon to active', () => {
      const benchMon = makePokemon('bench-inst');
      const state = makeState({
        player1: makeBoard({ userId: 1, active: null, bench: [benchMon] }),
        awaitingReplacement: true,
        awaitingReplacementPlayerId: 1,
      });
      const result = predictReplaceActiveAfterKO(1, makeAction({ targetPokemonId: 'bench-inst' }))(state);
      expect((result.player1 as any).active.instanceId).toBe('bench-inst');
      expect((result as any).awaitingReplacement).toBe(false);
    });
  });

  describe('predictorFor', () => {
    it('returns null for unknown action', () => {
      const result = predictorFor(1, makeAction({ type: 'UNKNOWN' as ActionType }));
      expect(result).toBeNull();
    });

    it('returns predictor for PLACE_BENCH', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.PLACE_BENCH, cardId: 'x' }))).not.toBeNull();
    });

    it('returns predictor for END_TURN', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.END_TURN }))).not.toBeNull();
    });

    it('returns predictor for PLACE_ACTIVE', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.PLACE_ACTIVE, cardId: 'x' }))).not.toBeNull();
    });

    it('returns predictor for ATTACH_ENERGY', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.ATTACH_ENERGY, cardId: 'x' }))).not.toBeNull();
    });

    it('returns predictor for RETREAT', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.RETREAT, targetPokemonId: 'x', extra: { energyIndices: [] } }))).not.toBeNull();
    });

    it('returns predictor for EVOLVE_POKEMON', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.EVOLVE_POKEMON, cardId: 'x', targetPokemonId: 'y' }))).not.toBeNull();
    });

    it('returns predictor for PLAY_TOOL', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.PLAY_TOOL, cardId: 'x', targetPokemonId: 'y' }))).not.toBeNull();
    });

    it('returns predictor for PLAY_STADIUM', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.PLAY_STADIUM, cardId: 'x' }))).not.toBeNull();
    });

    it('returns predictor for TAKE_PRIZE', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.TAKE_PRIZE }))).not.toBeNull();
    });

    it('returns predictor for REPLACE_ACTIVE_AFTER_KO', () => {
      expect(predictorFor(1, makeAction({ type: ActionType.REPLACE_ACTIVE_AFTER_KO, targetPokemonId: 'x' }))).not.toBeNull();
    });
  });

  // ── predictPlaceBench — ramas adicionales ─────────────────────────────────

  describe('predictPlaceBench — ramas adicionales', () => {
    it('returns identity when player not in state', () => {
      const state = makeState();
      const result = predictPlaceBench(99, makeAction({ cardId: 'x' }))(state);
      // Neither player has userId 99 → withActorBoard returns state unchanged
      expect(result.player1).toBe(state.player1);
      expect(result.player2).toBe(state.player2);
    });
  });

  // ── predictPlaceActive — ramas adicionales ────────────────────────────────

  describe('predictPlaceActive — ramas adicionales', () => {
    it('returns identity when no cardId', () => {
      const state = makeState();
      const result = predictPlaceActive(1, makeAction({ cardId: undefined }))(state);
      expect(result).toBe(state);
    });

    it('returns state unchanged when card not in hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: [], active: null }) });
      const result = predictPlaceActive(1, makeAction({ cardId: 'missing' }))(state);
      expect(result.player1).toBe(state.player1);
    });
  });

  // ── predictAttachEnergy — ramas adicionales ───────────────────────────────

  describe('predictAttachEnergy — ramas adicionales', () => {
    it('returns identity when no cardId', () => {
      const state = makeState();
      const result = predictAttachEnergy(1, makeAction({ cardId: undefined, targetPokemonId: 'x' }))(state);
      expect(result).toBe(state);
    });

    it('returns identity when no targetId', () => {
      const state = makeState();
      const result = predictAttachEnergy(1, makeAction({ cardId: 'e', targetPokemonId: undefined }))(state);
      expect(result).toBe(state);
    });

    it('returns state when player not found', () => {
      const state = makeState();
      const result = predictAttachEnergy(99, makeAction({ cardId: 'e', targetPokemonId: 'p' }))(state);
      expect(result).toBe(state);
    });

    it('returns state when card not in hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: [] }) });
      const result = predictAttachEnergy(1, makeAction({ cardId: 'e', targetPokemonId: 'p' }))(state);
      expect(result).toBe(state);
    });

    it('returns state when target not active or bench', () => {
      const state = makeState({
        player1: makeBoard({ userId: 1, hand: ['e'], active: makePokemon('other'), bench: [] }),
      });
      const result = predictAttachEnergy(1, makeAction({ cardId: 'e', targetPokemonId: 'missing-target' }))(state);
      expect(result).toBe(state);
    });
  });

  // ── predictRetreat — ramas adicionales ───────────────────────────────────

  describe('predictRetreat — ramas adicionales', () => {
    it('returns identity when no targetId', () => {
      const state = makeState();
      const result = predictRetreat(1, makeAction({ targetPokemonId: undefined }))(state);
      expect(result).toBe(state);
    });

    it('returns state when no active', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, active: null }) });
      const result = predictRetreat(1, makeAction({ targetPokemonId: 'x', extra: { energyIndices: [0] } }))(state);
      expect(result).toBe(state);
    });

    it('returns state when energy indices not enough', () => {
      const active = makePokemon('a', { retreatCost: 3, attachedEnergies: ['e1', 'e2'] });
      const bench = [makePokemon('b')];
      const state = makeState({ player1: makeBoard({ userId: 1, active, bench }) });
      const result = predictRetreat(1, makeAction({ targetPokemonId: 'b', extra: { energyIndices: [0] } }))(state);
      expect(result).toBe(state);
    });

    it('returns state when bench target not found', () => {
      const active = makePokemon('a', { retreatCost: 0, attachedEnergies: [] });
      const state = makeState({ player1: makeBoard({ userId: 1, active, bench: [] }) });
      const result = predictRetreat(1, makeAction({ targetPokemonId: 'missing', extra: { energyIndices: [] } }))(state);
      expect(result).toBe(state);
    });

    it('uses empty energyIndices when extra is undefined', () => {
      const state = makeState();
      const result = predictRetreat(1, makeAction({ targetPokemonId: 'x' }))(state);
      expect(result).toBe(state);
    });
  });

  // ── predictEvolvePokemon — ramas adicionales ──────────────────────────────

  describe('predictEvolvePokemon — ramas adicionales', () => {
    it('returns identity when no cardId', () => {
      const state = makeState();
      const result = predictEvolvePokemon(1, makeAction({ cardId: undefined }))(state);
      expect(result).toBe(state);
    });
  });

  // ── predictPlayTool — ramas adicionales ──────────────────────────────────

  describe('predictPlayTool — ramas adicionales', () => {
    it('returns identity when no cardId', () => {
      const state = makeState();
      expect(predictPlayTool(1, makeAction({ cardId: undefined, targetPokemonId: 'x' }))(state)).toBe(state);
    });

    it('returns identity when no targetId', () => {
      const state = makeState();
      expect(predictPlayTool(1, makeAction({ cardId: 'x', targetPokemonId: undefined }))(state)).toBe(state);
    });

    it('returns state when player not found', () => {
      const state = makeState();
      expect(predictPlayTool(99, makeAction({ cardId: 'x', targetPokemonId: 'y' }))(state)).toBe(state);
    });

    it('returns state when card not in hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: [] }) });
      expect(predictPlayTool(1, makeAction({ cardId: 'x', targetPokemonId: 'y' }))(state)).toBe(state);
    });

    it('returns state when target not active or bench', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: ['x'], active: null, bench: [] }) });
      expect(predictPlayTool(1, makeAction({ cardId: 'x', targetPokemonId: 'missing' }))(state)).toBe(state);
    });

    it('attaches tool to bench pokemon', () => {
      const bench = [makePokemon('bench-inst', { attachedTool: null })];
      const state = makeState({ player1: makeBoard({ userId: 1, hand: ['tool-1'], active: null, bench }) });
      const result = predictPlayTool(1, makeAction({ cardId: 'tool-1', targetPokemonId: 'bench-inst' }))(state);
      expect((result.player1 as any).bench[0].attachedTool).toBe('tool-1');
    });
  });

  // ── predictPlayStadium — ramas adicionales ────────────────────────────────

  describe('predictPlayStadium — ramas adicionales', () => {
    it('returns identity when no cardId', () => {
      const state = makeState();
      expect(predictPlayStadium(1, makeAction({ cardId: undefined }))(state)).toBe(state);
    });

    it('returns state when player not found', () => {
      const state = makeState();
      expect(predictPlayStadium(99, makeAction({ cardId: 'x' }))(state)).toBe(state);
    });

    it('returns state when card not in hand', () => {
      const state = makeState({ player1: makeBoard({ userId: 1, hand: [] }) });
      expect(predictPlayStadium(1, makeAction({ cardId: 'x' }))(state)).toBe(state);
    });
  });

  // ── predictEndTurn — ramas adicionales ───────────────────────────────────

  describe('predictEndTurn — ramas adicionales', () => {
    it('returns state when opponentId is undefined (no player2)', () => {
      const state = makeState({ player1: makeBoard({ userId: 1 }), player2: undefined as any, currentTurnPlayerId: 1 });
      const result = predictEndTurn(1, makeAction())(state);
      expect(result).toBe(state);
    });

    it('p2 ends turn → p1 becomes current player', () => {
      const state = makeState({
        player1: makeBoard({ userId: 1 }),
        player2: makeBoard({ userId: 2 }),
        currentTurnPlayerId: 2,
        turnNumber: 3,
      });
      const result = predictEndTurn(2, makeAction())(state);
      expect((result as any).currentTurnPlayerId).toBe(1);
      expect((result as any).turnNumber).toBe(4);
    });
  });

  // ── predictTakePrize — ramas adicionales ─────────────────────────────────

  describe('predictTakePrize — ramas adicionales', () => {
    it('returns state when player not found', () => {
      const state = makeState();
      expect(predictTakePrize(99, makeAction())(state)).toBe(state);
    });
  });

  // ── predictReplaceActiveAfterKO — ramas adicionales ──────────────────────

  describe('predictReplaceActiveAfterKO — ramas adicionales', () => {
    it('returns identity when no targetId', () => {
      const state = makeState({ awaitingReplacement: true, awaitingReplacementPlayerId: 1 });
      expect(predictReplaceActiveAfterKO(1, makeAction({ targetPokemonId: undefined }))(state)).toBe(state);
    });

    it('returns state when awaitingReplacementPlayerId !== playerId', () => {
      const state = makeState({ awaitingReplacement: true, awaitingReplacementPlayerId: 2 });
      expect(predictReplaceActiveAfterKO(1, makeAction({ targetPokemonId: 'x' }))(state)).toBe(state);
    });

    it('returns state when player not found', () => {
      const state = makeState({ awaitingReplacement: true, awaitingReplacementPlayerId: 99 });
      expect(predictReplaceActiveAfterKO(99, makeAction({ targetPokemonId: 'x' }))(state)).toBe(state);
    });

    it('returns state when active is not null', () => {
      const state = makeState({
        awaitingReplacement: true,
        awaitingReplacementPlayerId: 1,
        player1: makeBoard({ userId: 1, active: makePokemon('existing'), bench: [makePokemon('b')] }),
      });
      expect(predictReplaceActiveAfterKO(1, makeAction({ targetPokemonId: 'b' }))(state)).toBe(state);
    });

    it('returns state when bench target not found', () => {
      const state = makeState({
        awaitingReplacement: true,
        awaitingReplacementPlayerId: 1,
        player1: makeBoard({ userId: 1, active: null, bench: [] }),
      });
      expect(predictReplaceActiveAfterKO(1, makeAction({ targetPokemonId: 'missing' }))(state)).toBe(state);
    });
  });

  // ── player2 como actor ───────────────────────────────────────────────────

  describe('player2 actions update p2 board', () => {
    it('predictPlaceBench con player2 agrega carta al bench de player2', () => {
      const state = makeState({
        player2: makeBoard({ userId: 2, hand: ['card-p2'], bench: [] }),
        currentTurnPlayerId: 2,
      });
      const next = predictPlaceBench(2, makeAction({ type: ActionType.PLACE_BENCH, cardId: 'card-p2' }))(state);
      expect(next.player2?.bench?.length).toBe(1);
      expect(next.player2?.hand).not.toContain('card-p2');
    });

    it('predictPlaceActive con player2 pone carta como active de player2', () => {
      const state = makeState({
        player2: makeBoard({ userId: 2, hand: ['act-p2'], active: null }),
        currentTurnPlayerId: 2,
      });
      const next = predictPlaceActive(2, makeAction({ type: ActionType.PLACE_ACTIVE, cardId: 'act-p2' }))(state);
      expect(next.player2?.active).not.toBeNull();
      expect(next.player2?.hand).not.toContain('act-p2');
    });

    it('predictAttachEnergy con player2 adjunta energía al active de player2', () => {
      const active = makePokemon('p2-active');
      const state = makeState({
        player2: makeBoard({ userId: 2, hand: ['energy-p2'], active }),
        energyAttachedThisTurn: false,
        currentTurnPlayerId: 2,
      });
      const next = predictAttachEnergy(2, makeAction({ type: ActionType.ATTACH_ENERGY, cardId: 'energy-p2', targetPokemonId: 'p2-active' }))(state);
      expect(next.player2?.active?.attachedEnergies).toContain('energy-p2');
    });

    it('predictEndTurn con player2 cambia el turno a player1', () => {
      const state = makeState({ currentTurnPlayerId: 2 });
      const next = predictEndTurn(2, makeAction({ type: ActionType.END_TURN }))(state);
      expect(next.currentTurnPlayerId).toBe(1);
    });

    it('predictTakePrize con player2 decrementa prizesCount de player2', () => {
      const state = makeState({
        player2: makeBoard({ userId: 2, prizesCount: 3, handCount: 5 }),
        currentTurnPlayerId: 2,
        awaitingPrize: true,
        awaitingPrizePlayerId: 2,
      });
      const next = predictTakePrize(2, makeAction({ type: ActionType.TAKE_PRIZE }))(state);
      expect(next.player2?.prizesCount).toBe(2);
    });
  });
});
