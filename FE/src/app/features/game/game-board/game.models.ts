export enum ActionType {
  CONFIRM_DRAW = 'CONFIRM_DRAW',
  PLACE_ACTIVE = 'PLACE_ACTIVE',
  PLACE_BENCH = 'PLACE_BENCH',
  CONFIRM_SETUP = 'CONFIRM_SETUP',
  PLAY_BASIC_POKEMON = 'PLAY_BASIC_POKEMON',
  EVOLVE_POKEMON = 'EVOLVE_POKEMON',
  ATTACH_ENERGY = 'ATTACH_ENERGY',
  PLAY_ITEM = 'PLAY_ITEM',
  PLAY_SUPPORTER = 'PLAY_SUPPORTER',
  PLAY_STADIUM = 'PLAY_STADIUM',
  PLAY_TOOL = 'PLAY_TOOL',
  RETREAT = 'RETREAT',
  USE_ABILITY = 'USE_ABILITY',
  DECLARE_ATTACK = 'DECLARE_ATTACK',
  TAKE_PRIZE = 'TAKE_PRIZE',
  REPLACE_ACTIVE_AFTER_KO = 'REPLACE_ACTIVE_AFTER_KO',
  SELECT_BENCH_TARGETS = 'SELECT_BENCH_TARGETS',
  SELECT_ATTACH_TARGETS = 'SELECT_ATTACH_TARGETS',
  SELECT_ENERGY_MOVE = 'SELECT_ENERGY_MOVE',
  SELECT_SWITCH_TARGET = 'SELECT_SWITCH_TARGET',
  SELECT_DECK_SEARCH_TARGET = 'SELECT_DECK_SEARCH_TARGET',
  END_TURN = 'END_TURN',
  CONCEDE = 'CONCEDE',
  CHOOSE_FIRST_PLAYER = 'CHOOSE_FIRST_PLAYER',
  MULLIGAN_ACK = 'MULLIGAN_ACK',
  CLIENT_READY = 'CLIENT_READY',
}

export enum StatusCondition {
  POISONED = 'POISONED',
  BURNED = 'BURNED',
  PARALYZED = 'PARALYZED',
  ASLEEP = 'ASLEEP',
  CONFUSED = 'CONFUSED',
}

export type DamageType = 'FIXED' | 'PLUS' | 'TIMES' | 'NONE';

export interface WeaknessRule {
  type: string;
  value: number;
}

export interface AttackDefinition {
  name: string;
  cost: string[];
  convertedEnergyCost: number;
  baseDamage: number;
  damageType: DamageType;
  text: string;
}

export interface AbilityDef {
  name: string;
  text: string;
  activated: boolean;
  oncePerTurn: boolean;
}

export interface AttachedEnergySummary {
  cardId: string;
  name: string;
  kind: 'BASIC' | 'SPECIAL' | 'UNKNOWN';
  provides: string[];
  units: number;
  providesAny: boolean;
}

export interface InPlayPokemonDTO {
  instanceId: string;
  cardId: string;
  imageSmallUrl?: string;
  name: string;
  maxHp: number;
  currentHp: number;
  damage: number;
  types: string[];
  weaknesses: WeaknessRule[];
  resistances: WeaknessRule[];
  retreatCost: number;
  attacks: AttackDefinition[];
  abilities: AbilityDef[];
  abilitiesUsedThisTurn: string[];
  attachedEnergies: string[];
  attachedTool: string | null;
  statusConditions: StatusCondition[];
  turnsInPlay: number;
  evolvedThisTurn: boolean;
  ex: boolean;
  mega: boolean;
}

export interface PlayerBoardDTO {
  userId: number;
  hand: string[] | null;
  handCount: number;
  /** Full deck of cardIds — only present for the viewer's own board (BE sanitizes
   * the opponent's to null). Needed for Evosoda / Great Ball / Professor's Letter. */
  deck?: string[] | null;
  deckSize: number;
  prizesCount: number;
  active: InPlayPokemonDTO | null;
  bench: InPlayPokemonDTO[];
  discardPile: string[];
  activeEnergySummaries?: AttachedEnergySummary[];
  benchEnergySummaries?: Record<string, AttachedEnergySummary[]>;
  /** Card IDs that can't be played right now (TCG "no effect" rule). Only present on viewer's own board. */
  unplayableItemCardIds?: string[] | null;
}

export interface PendingBenchDamageDTO {
  attackerInstanceId: string;
  defenderInstanceId: string;
  attackName: string;
  amount: number;
  count: number;
  applyWeaknessResistance: boolean;
}

/** Shape of the MULLIGAN_REVEAL WebSocket event payload. */
export interface MulliganRevealEvent {
  revealId: string;
  playerId: number;
  mulliganCount: number;
  /** Cards being revealed — present for the opponent; absent (null) when the viewer is the mulligan player. */
  handCards: string[] | null;
  deadlineEpochMs: number;
}

/** One pending reveal entry inside GameStateDTO — used for reconnect/snapshot replay. */
export interface PendingMulliganRevealDTO {
  revealId: string;
  playerId: number;
  mulliganCount: number;
  /** Null when the viewer is the mulligan player (BE sanitizes their own reveal). */
  handCards: string[] | null;
  deadlineEpochMs: number;
}

export interface PendingEnergyMoveDTO {
  attackerInstanceId: string;
  attackerCardId: string;
  defenderInstanceId: string;
  attackName: string;
  availableEnergyIndices: number[];
  availableTargetInstanceIds: string[];
}

export interface PendingDeckSearchDTO {
  attackerInstanceId: string;
  attackerCardId: string;
  attackName: string;
  requiredType: string | null;
  requiredSupertype: string | null;
  eligibleCardIds: string[];
  shuffleAfter: boolean;
}

export interface PendingDiscardEnergyAttachDTO {
  attackerInstanceId: string;
  attackerCardId: string;
  attackName: string;
  energyType: string;
  selectionMode: 'FIXED' | 'COIN_FLIP';
  headsCount: number;
  energyCardIds: string[];
  count: number;
  sourceZone: 'DISCARD' | 'DECK';
  distinctTargets: boolean;
}

export interface GameStateDTO {
  gameId: number;
  currentStateName: string;
  currentTurnPlayerId: number;
  turnNumber: number;
  awaitingReplacement: boolean;
  awaitingReplacementPlayerId: number | null;
  awaitingPrize: boolean;
  awaitingPrizePlayerId: number | null;
  awaitingBenchSelection?: boolean;
  awaitingBenchSelectionPlayerId?: number | null;
  pendingBenchDamage?: PendingBenchDamageDTO | null;
  /** True while an attack effect (Rapid Spin et al.) queued a bench switch
   *  that must be resolved before END_TURN can fire. */
  awaitingSwitchSelection?: boolean;
  awaitingSwitchPlayerId?: number | null;
  awaitingEnergyMoveSelection?: boolean;
  awaitingEnergyMovePlayerId?: number | null;
  pendingEnergyMove?: PendingEnergyMoveDTO | null;
  awaitingAttachSelection?: boolean;
  awaitingAttachSelectionPlayerId?: number | null;
  pendingDiscardEnergyAttach?: PendingDiscardEnergyAttachDTO | null;
  awaitingDeckSearchSelection?: boolean;
  awaitingDeckSearchPlayerId?: number | null;
  pendingDeckSearch?: PendingDeckSearchDTO | null;
  finished: boolean;
  winnerId: number | null;
  /** Reason the game ended (CONCEDE, prize-out, …). Null while in progress. */
  endReason?: string | null;
  matchType: string;
  botPersonality?: string | null;
  firstTurnAttackBlocked: boolean;
  coinFlipWinnerId: number | null;
  setupConfirmedPlayerIds: number[];
  /** Current sub-phase within SETUP. Used to detect when to send CLIENT_READY. */
  setupSubPhase?: string | null;
  /** Per-player redraw count during SETUP. Used to replay the mulligan
   * ceremony for clients that subscribed after the live MULLIGAN events. */
  mulliganCounts?: Record<number, number> | null;
  /**
   * Non-null while setupSubPhase === MULLIGAN_REVEAL_PENDING. Used to rebuild
   * modal/overlay on reconnect using the original server deadline (no timer restart).
   * handCards is null for the viewer who is the mulligan player.
   */
  pendingMulliganReveals?: PendingMulliganRevealDTO[] | null;
  energyAttachedThisTurn: boolean;
  supporterPlayedThisTurn: boolean;
  retreatedThisTurn: boolean;
  /** ISO-8601 instant when the current turn started. Null before first turn. */
  turnStartedAt: string | null;
  /** ISO-8601 instant when the current turn/action window expires. */
  turnTimeoutAt?: string | null;
  /** Server-authoritative turn timeout duration. */
  turnLimitSeconds?: number | null;
  /** ISO-8601 instant when the visible per-turn clock expires. */
  turnActionDeadlineAt?: string | null;
  /** Server-authoritative visible turn clock duration. */
  turnActionLimitSeconds?: number | null;
  /** Consecutive timeout counters by player id. */
  consecutiveTimeouts?: Record<string, number> | null;
  /** Consecutive timeouts needed to lose by timeout. */
  consecutiveTimeoutLimit?: number | null;
  activeStadiumCardId: string | null;
  activeStadiumOwnerId: number | null;
  player1: PlayerBoardDTO;
  player2: PlayerBoardDTO;
}

export interface GameEvent {
  eventType: string;
  gameId: number;
  timestamp: string;
  payload: Record<string, unknown>;
  private?: boolean;
  privateTargetUserId?: number | null;
}

export interface MatchResultPayload {
  result: 'WIN' | 'LOSS';
  ratingBefore: number;
  ratingAfter: number;
  ratingDelta: number;
  leagueBefore: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'CRIMSON' | 'IRIDESCENT';
  leagueAfter: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'CRIMSON' | 'IRIDESCENT';
  baseXp: number;
  koXp: number;
  requestedXp: number;
  awardedXp: number;
  dailyXp: number;
  dailyCap: number;
  experienceBefore: number;
  experienceAfter: number;
  levelBefore: number;
  levelAfter: number;
}

export interface GameAction {
  type: ActionType;
  cardId?: string;
  targetPokemonId?: string;
  attackName?: string;
  /**
   * Free-form bag for action-specific data. Frente C piggybacks a `txId` here so
   * the BE can echo it in STATE_SYNC and the FE can release its pending lock.
   */
  extra?: Record<string, unknown>;
}

export interface GameActionResult {
  success: boolean;
  error: string | null;
  events: GameEvent[];
}

export interface CreateGameRequest {
  deckId: number;
  matchType: 'PVE' | 'PVP';
  botDifficulty?: 'EASY' | 'MEDIUM' | 'HARD';
  /** UI language for PVE bot chat, sourced from in-game Settings. */
  language?: 'es' | 'en';
}

export interface CreateGameResponse {
  gameId: number;
  matchType: string;
  status: string;
}

export interface ActiveGameResponse {
  gameId: number;
  matchType: string;
  roomCode: string | null;
  botDifficulty: string | null;
  opponentId: number | null;
  turnNumber: number;
}
