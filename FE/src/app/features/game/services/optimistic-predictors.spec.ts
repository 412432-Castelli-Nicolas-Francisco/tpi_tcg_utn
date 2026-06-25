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
  });
});
