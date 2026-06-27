import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  DestroyRef,
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../auth/shared/auth.service';
import { Card, isPokemonSupertype } from '../../../shared/models/card.models';
import { energyIconUrl } from '../utils/energy-icon.utils';
import { CardService } from '../../../shared/services/card.service';
import {
  ActionType,
  GameAction,
  GameActionResult,
  GameEvent,
  GameStateDTO,
  InPlayPokemonDTO,
  MatchResultPayload,
  PendingMulliganRevealDTO,
  PlayerBoardDTO,
} from './game.models';
import { GameService } from './game.service';
import { WebSocketService } from './websocket.service';
import { PendingActionService, PendingScope } from '../services/pending-action.service';
import { OptimisticGameStore } from '../services/optimistic-game-store.service';
import { predictorFor } from '../services/optimistic-predictors';
import { CardFlightService } from '../services/card-flight.service';
import { EvolutionOverlayService } from '../services/evolution-overlay.service';
import { CardDetailComponent } from '../../pokedex/cards/card-detail/card-detail.component';
import { ActionButtonsComponent } from '../action-buttons/action-buttons.component';
import { ArenaStageComponent } from '../components/arena-stage/arena-stage.component';
import { BenchZoneComponent } from '../bench-zone/bench-zone.component';
import { BetweenTurnsSummaryComponent } from '../components/between-turns-summary/between-turns-summary.component';
import { BattleLogToggleComponent } from '../components/battle-log-toggle/battle-log-toggle.component';
import { ChatToggleComponent } from '../components/chat-toggle/chat-toggle.component';
import { CoinFlipOverlayComponent } from '../components/coin-flip-overlay/coin-flip-overlay.component';
import { DeckDiscardComponent } from '../components/deck-discard/deck-discard.component';
import { DiscardInspectorComponent } from '../components/discard-inspector/discard-inspector.component';
import {
  DeckDiscardBrowserComponent,
  DeckDiscardBrowserConfig,
  BrowserCardPreview,
} from '../components/deck-discard-browser/deck-discard-browser.component';
import { GameOverModalComponent } from '../components/game-over-modal/game-over-modal.component';
import { GameModalComponent } from '../components/game-modal/game-modal.component';
import { HandCountComponent } from '../components/hand-count/hand-count.component';
import { HandZoneComponent } from '../hand-zone/hand-zone.component';
import { MulliganBannerComponent } from '../components/mulligan-banner/mulligan-banner.component';
import { MulliganRevealModalComponent } from '../components/mulligan-reveal-modal/mulligan-reveal-modal.component';
import { MulliganWaitingOverlayComponent } from '../components/mulligan-waiting-overlay/mulligan-waiting-overlay.component';
import { MulliganCeremonyService } from '../services/mulligan-ceremony.service';
import { MatchStartBannerComponent } from '../components/match-start-banner/match-start-banner.component';
import { MatchStartOverlayService } from '../services/match-start-overlay.service';
import { TrainerPlayBannerComponent } from '../components/trainer-play-banner/trainer-play-banner.component';
import { TrainerPlayOverlayService } from '../services/trainer-play-overlay.service';
import { CoinFlipOverlayService } from '../services/coin-flip-overlay.service';
import { EventDispatchContext, EventSequencerService } from '../services/event-sequencer.service';
import { NotificationCenterComponent } from '../notification-center/notification-center.component';
import { PlayerFrameComponent } from '../components/player-frame/player-frame.component';
import { ActivePokemonComponent } from '../components/active-pokemon/active-pokemon.component';
import { DamageBreakdown, DamageBreakdownOverlayComponent, DamageStep } from '../components/damage-breakdown-overlay/damage-breakdown-overlay.component';
import { PrizeStackComponent } from '../components/prize-stack/prize-stack.component';
import { SettingsMenuComponent } from '../components/settings-menu/settings-menu.component';
import { LobbyTransitionOverlayComponent } from '../components/lobby-transition-overlay/lobby-transition-overlay.component';
import { LobbyTransitionService } from '../services/lobby-transition.service';
import { StadiumZoneComponent } from '../components/stadium-zone/stadium-zone.component';
import { requiredPromptFor, isEligibleItemTarget, hasSubtype } from '../utils/game.utils';
import { canAttachEnergy } from '../utils/energy-attach.utils';
import { isEffectOnlyMove } from '../utils/attack-visual-target.utils';
import { gsap } from 'gsap';
import * as THREE from 'three';
import {
  buildEnergyMoveAction,
  EnergyMovePrompt,
  energyMovePromptFromState,
} from './energy-move.utils';
import {
  AttachSelectionMode,
  DiscardEnergyAttachPrompt,
  attachSelectionDescriptionKey,
  buildAttachTargetsAction,
  discardEnergyAttachPromptFromState,
} from './discard-energy-attach.utils';

const ACTIVE_DROP_ID = 'active-drop';

/**
 * Glyph drawn inside the attack projectile + burst particles, keyed by the
 * attacker's primary type. Read together with the type-specific colors in
 * styles.css (.attack-projectile[data-type=...] / .attack-impact[...]).
 */
const ATTACK_PROJECTILE_GLYPH: Record<string, string> = {
  Fire: '🔥',
  Water: '💧',
  Grass: '🍃',
  Lightning: '⚡',
  Psychic: '✦',
  Fighting: '💥',
  Darkness: '🌑',
  Metal: '✦',
  Dragon: '🐲',
  Fairy: '✨',
  Colorless: '★',
};
const DEFAULT_MUSIC_VOLUME = 12;
const MAX_MUSIC_GAIN = 0.28;
const HAND_CARD_FALLBACK_WIDTH = 122;
const HAND_CARD_OVERLAP_PX = 20;
const CARD_FLIGHT_LAND_MS = 1012;
const CARD_FLIGHT_TOTAL_MS = 1120;
const PVE_MULLIGAN_REVEAL_AUTO_ACK_MS = 1800;
const MUSIC_TRACKS = [
  {
    id: 'shredder-neozoic',
    name: 'Battle song 1',
    src: '/audio/battle-theme.m4a',
  },
  {
    id: 'battle-arcade',
    name: 'Battle song 2',
    src: '/audio/battle-arcade.m4a',
  },
  {
    id: 'battle-super-ancient',
    name: 'Battle song 3',
    src: '/audio/battle-super-ancient.m4a',
  },
  {
    id: 'battle-champion',
    name: 'Battle song 4',
    src: '/audio/battle-champion.m4a',
  },
  {
    id: 'battle-trainer-kanto',
    name: 'Battle song 5',
    src: '/audio/battle-trainer-kanto.m4a',
  },
  {
    id: 'battle-entei',
    name: 'Battle song 6',
    src: '/audio/battle-entei.m4a',
  },
  {
    id: 'battle-rival',
    name: 'Battle song 7',
    src: '/audio/battle-rival.m4a',
  },
  {
    id: 'battle-team-rocket',
    name: 'Battle song 8',
    src: '/audio/battle-team-rocket.m4a',
  },
  {
    id: 'battle-trainer-johto',
    name: 'Battle song 9',
    src: '/audio/battle-trainer-johto.m4a',
  },
  {
    id: 'team-rocket-hq',
    name: 'Battle song 10',
    src: '/audio/team-rocket-hq.m4a',
  },
  {
    id: 'pokeathlon-finals',
    name: 'Battle song 11',
    src: '/audio/pokeathlon-finals.m4a',
  },
] as const;
const DEFAULT_MUSIC_TRACK_ID = MUSIC_TRACKS[0].id;
const VICTORY_TRACKS = [
  '/audio/victory-wild-pokemon.mp3',
  '/audio/victory-trainer-battle.mp3',
  '/audio/victory-gym-leader.mp3',
  '/audio/victory-frontier-brain.mp3',
  '/audio/victory-trainer.mp3',
] as const;

type MusicTrackId = typeof MUSIC_TRACKS[number]['id'];

interface DrawFlight {
  id: number;
  cardImageUrl: string;
  width: number;
  height: number;
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
  midX: number;
  midY: number;
}

interface StadiumSweep {
  id: number;
  side: 'player' | 'opponent';
  x: number;
  y: number;
  edge: number;
}

interface MatchIntroInfo {
  matchType: string;
  botDifficulty: string | null;
  deckName: string;
  opponentName?: string | null;
}

function validMusicTrackId(id: string | null): MusicTrackId {
  return MUSIC_TRACKS.some((track) => track.id === id)
    ? (id as MusicTrackId)
    : DEFAULT_MUSIC_TRACK_ID;
}

@Component({
  selector: 'app-game-board',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    TranslatePipe,
    ActionButtonsComponent,
    ArenaStageComponent,
    CardDetailComponent,
    BenchZoneComponent,
    BetweenTurnsSummaryComponent,
    BattleLogToggleComponent,
    ChatToggleComponent,
    CoinFlipOverlayComponent,
    DeckDiscardComponent,
    DeckDiscardBrowserComponent,
    DiscardInspectorComponent,
    GameOverModalComponent,
    GameModalComponent,
    HandCountComponent,
    HandZoneComponent,
    MulliganBannerComponent,
    MulliganRevealModalComponent,
    MulliganWaitingOverlayComponent,
    MatchStartBannerComponent,
    TrainerPlayBannerComponent,
    NotificationCenterComponent,
    PlayerFrameComponent,
    ActivePokemonComponent,
    DamageBreakdownOverlayComponent,
    PrizeStackComponent,
    SettingsMenuComponent,
    StadiumZoneComponent,
    LobbyTransitionOverlayComponent,
  ],
  templateUrl: './game-board.component.html',
  styleUrl: './game-board.component.css',
  host: {
    '(click)': 'onBoardClick($event)',
    // Safari 26.x crashea (EXC_BREAKPOINT en NSWindow _postWindowNeedsLayout)
    // cuando el popup-menu-proxy nativo se resuelve mientras GSAP muta el DOM
    // bajo el ancla. Bloqueamos la ruta IPC `showPopupMenuFromFrame` desde el
    // host: un único listener cubre todo el tablero sin parchear cada carta.
    '(contextmenu)': '$event.preventDefault()',
    '(dragstart)': '$event.preventDefault()',
  },
})
export class GameBoardComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly destroyRef = inject(DestroyRef);

  @ViewChild('myActiveAnchor', { read: ElementRef })
  private myActiveAnchor?: ElementRef<HTMLElement>;

  @ViewChild('myDeckAnchor', { read: ElementRef })
  private myDeckAnchor?: ElementRef<HTMLElement>;

  @ViewChild('myHandAnchor', { read: ElementRef })
  private myHandAnchor?: ElementRef<HTMLElement>;

  @ViewChild('myPrizesAnchor', { read: ElementRef })
  private myPrizesAnchor?: ElementRef<HTMLElement>;

  @ViewChild('oppDeckAnchor', { read: ElementRef })
  private oppDeckAnchor?: ElementRef<HTMLElement>;

  @ViewChild('oppHandAnchor', { read: ElementRef })
  private oppHandAnchor?: ElementRef<HTMLElement>;

  @ViewChild('oppPrizesAnchor', { read: ElementRef })
  private oppPrizesAnchor?: ElementRef<HTMLElement>;

  @ViewChild('myStadiumAnchor', { read: ElementRef })
  private myStadiumAnchor?: ElementRef<HTMLElement>;

  @ViewChild('oppStadiumAnchor', { read: ElementRef })
  private oppStadiumAnchor?: ElementRef<HTMLElement>;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  readonly lobbyTransition = inject(LobbyTransitionService);
  private readonly gameService = inject(GameService);
  private readonly wsService = inject(WebSocketService);
  private readonly authService = inject(AuthService);
  private readonly translate = inject(TranslateService);
  private readonly pendingAction = inject(PendingActionService);
  private readonly optimisticStore = inject(OptimisticGameStore);
  private readonly cardFlight = inject(CardFlightService);
  private readonly evolutionOverlay = inject(EvolutionOverlayService);
  readonly mulliganCeremony = inject(MulliganCeremonyService);
  readonly matchStartOverlay = inject(MatchStartOverlayService);
  readonly trainerPlayOverlay = inject(TrainerPlayOverlayService);
  readonly coinFlipOverlay = inject(CoinFlipOverlayService);
  private readonly eventSequencer = inject(EventSequencerService);
  readonly landingBenchSlotIndex = signal<number | null>(null);
  /** Counter of in-flight PLACE_ACTIVE clones; slot stays hidden while > 0. */
  readonly landingActive = signal<number>(0);
  /** Instance ids whose bench→active flight has already been started from
   *  onAction (so the optimistic predictor doesn't strand the source rect).
   *  ACTIVE_REPLACED handler consumes these to avoid double-firing. */
  private readonly _benchActiveFlightFired = new Set<string>();
  readonly handDragging = signal(false);

  /**
   * Stash for the pre-flight info of an EVOLVE_POKEMON action. Set by the call
   * site (drop handler or tap-target handler) right before onAction so the
   * EVOLVE branch inside onAction can resolve the flight origin without
   * looking up a hand-card element that the predictor has already removed.
   */
  private _pendingEvolveFromInfo: { fromRect: DOMRect; imageUrl: string; imageLargeUrl?: string; subtypes?: string[] } | null = null;

  // GSAP iter 6 — track prize-count transitions per side so we only trigger
  // the deck → prize stack flights once, when the count first jumps from 0 to
  // N (the match-start moment). The `Initialized` flag prevents the effect
  // from firing on the very first observation, which lets users reload mid-
  // match without replaying the setup animation.
  private _myPrizesCountSeen = 0;
  private _oppPrizesCountSeen = 0;
  /** One-shot guard for replaying MULLIGAN ceremonies from the initial state
   * snapshot (covers clients that subscribed after the live events fired). */
  private _mulliganReplayed = false;
  /** One-shot guard for replaying mulligan REVEAL pending state from snapshot. */
  private _mulliganRevealReplayed = false;
  /** Resolve fn for the current MULLIGAN_REVEAL event Promise (held by EventSequencer). */
  private _mulliganRevealResolve?: () => void;
  private _mulliganRevealTimer?: ReturnType<typeof setTimeout>;
  private _mulliganRevealAutoAckTimer?: ReturnType<typeof setTimeout>;
  private _mulliganRevealAutoAckRevealId?: string;
  /** Cursor for the accumulating wsService.events() array — guarantees no
   * event is missed even when several arrive synchronously (Angular effects
   * batch on signal writes; reading `lastEvent()` only captures the latest). */
  private _processedEventCount = 0;
  private _myPrizesInitialized = false;
  private _oppPrizesInitialized = false;
  readonly isActionLocked = this.pendingAction.isLocked;
  readonly warnSlowNetwork = this.pendingAction.warnSlowNetwork;
  private readonly battleMusic = new Audio('/audio/battle-theme.m4a');
  private readonly buttonClickSound = new Audio('/audio/button-click.m4a');
  private readonly attackHitSound = new Audio('/audio/attack-hit.m4a');
  private readonly energyAttachSound = new Audio('/audio/energy-attach.m4a');
  private readonly prizeTakenSound = new Audio('/audio/prize-taken.m4a');
  private readonly evolutionSound = new Audio('/audio/evolution-level-up.mp3');
  private readonly mulliganSound = new Audio('/audio/turn-notification.m4a');
  private readonly chargingSound = new Audio('/audio/charging.m4a');
  private readonly victorySound = new Audio();

  gameId = 0;

  readonly gameState = this.wsService.state;
  readonly lastDamage = this.wsService.lastDamage;
  readonly lastKO = this.wsService.lastKO;
  readonly lastStatusTick = this.wsService.lastStatusTick;
  readonly lastStatusApplied = this.wsService.lastStatusApplied;
  readonly lastAttackDeclared = this.wsService.lastAttackDeclared;
  readonly lastHeal = this.wsService.lastHeal;

  readonly youLabel = signal(this.translate.instant('GAME.BOARD.YOU_LABEL'));
  /** Nombre real de cuenta. Se mantiene separado de la etiqueta genérica del tablero. */
  readonly playerUsername = signal('');
  readonly opponentLabel = computed(() => {
    const state = this.gameState();
    if (state?.botPersonality) {
      const p = state.botPersonality;
      return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
    }
    return this.matchIntroInfo().opponentName ?? this.translate.instant('GAME.BOARD.OPPONENT_LABEL');
  });
  readonly yourStadiumLabel = this.translate.instant('GAME.BOARD.YOUR_STADIUM');

  readonly myUserId = signal<number | null>(null);

  readonly myBoard = computed<PlayerBoardDTO | null>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    if (!state || uid === null) return null;
    return state.player1.userId === uid ? state.player1 : state.player2;
  });

  readonly opponentBoard = computed<PlayerBoardDTO | null>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    if (!state || uid === null) return null;
    return state.player1.userId === uid ? state.player2 : state.player1;
  });

  readonly myStadiumCardId = computed<string | null>(() => {
    const state = this.gameState();
    const board = this.myBoard();
    if (!state?.activeStadiumCardId || !board) return null;
    return state.activeStadiumOwnerId === board.userId ? state.activeStadiumCardId : null;
  });

  readonly opponentStadiumCardId = computed<string | null>(() => {
    const state = this.gameState();
    const board = this.opponentBoard();
    if (!state?.activeStadiumCardId || !board) return null;
    return state.activeStadiumOwnerId === board.userId ? state.activeStadiumCardId : null;
  });

  readonly isMyTurn = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return state !== null && uid !== null && state.currentTurnPlayerId === uid;
  });

  readonly currentState = computed<string>(() => this.gameState()?.currentStateName ?? '');

  readonly stateLabel = computed(() => {
    const stateMap: Record<string, string> = {
      'SETUP': 'GAME.BOARD.STATE_SETUP',
      'MAIN_PHASE': 'GAME.BOARD.STATE_MAIN_PHASE',
      'ATTACK_PHASE': 'GAME.BOARD.STATE_ATTACK_PHASE',
      'AWAIT_FIRST_PLAYER_CHOICE': 'GAME.BOARD.STATE_AWAIT_FIRST_PLAYER_CHOICE',
    };
    const key = stateMap[this.currentState()] ?? 'GAME.BOARD.STATE_UNKNOWN';
    return this.translate.instant(key);
  });
  readonly gameFinished = computed<boolean>(() => this.gameState()?.finished ?? false);
  readonly awaitingReplacement = computed<boolean>(() => this.gameState()?.awaitingReplacement ?? false);

  readonly amIAwaitingReplacement = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null && state?.awaitingReplacementPlayerId === uid;
  });

  readonly amIAwaitingPrize = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null && state?.awaitingPrizePlayerId === uid;
  });

  readonly amIAwaitingBenchSelection = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null
      && !!state?.awaitingBenchSelection
      && state.awaitingBenchSelectionPlayerId === uid;
  });

  /** Mirror of BE awaitingSwitchSelection — true if a Rapid-Spin-style pending
   *  switch belongs to ME. Used for overlay logic and turn-action gating. */
  readonly amIAwaitingSwitchSelection = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null
      && !!state?.awaitingSwitchSelection
      && state.awaitingSwitchPlayerId === uid;
  });

  readonly amIAwaitingEnergyMoveSelection = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null
      && !!state?.awaitingEnergyMoveSelection
      && state.awaitingEnergyMovePlayerId === uid;
  });

  readonly energyMovePrompt = signal<EnergyMovePrompt | null>(null);

  readonly energyMoveTargets = computed<InPlayPokemonDTO[]>(() => {
    const prompt = this.energyMovePrompt();
    if (!prompt) return [];
    const myBench = this.myBoard()?.bench ?? [];
    return prompt.availableTargetInstanceIds
      .map(id => myBench.find(pokemon => pokemon.instanceId === id))
      .filter((pokemon): pokemon is InPlayPokemonDTO => !!pokemon);
  });

  readonly energyMoveOptions = computed(() => {
    const prompt = this.energyMovePrompt();
    const summaries = this.myBoard()?.activeEnergySummaries ?? [];
    if (!prompt) return [];
    return prompt.availableEnergyIndices
      .filter(index => index >= 0 && index < summaries.length)
      .map(index => ({ index, energy: summaries[index] }));
  });

  /** Driven by SWITCH_REQUESTED event. Holds the prompt context until the player
   *  picks a bench Pokémon (or auto-resolved). Distinct from benchSelectionPrompt
   *  because the targets come from the PLAYER'S OWN bench, not the opponent's. */
  readonly switchSelectionPrompt = signal<{
    reason: string;
    sourceAttackName: string;
    sourceCardId: string;
    availableInstanceIds: string[];
  } | null>(null);

  readonly switchSelectionTargets = computed<InPlayPokemonDTO[]>(() => {
    const prompt = this.switchSelectionPrompt();
    if (!prompt) return [];
    const myBench = this.myBoard()?.bench ?? [];
    return prompt.availableInstanceIds
      .map(id => myBench.find(p => p.instanceId === id))
      .filter((p): p is InPlayPokemonDTO => !!p);
  });

  /** Locally-managed bench-selection prompt (driven by BENCH_TARGETS_REQUESTED).
   *  Mirrors the BE await-flags but is set/cleared independently from the
   *  EventSequencer so the overlay opens exactly when the event fires. */
  readonly benchSelectionPrompt = signal<{
    attackName: string;
    amount: number;
    count: number;
    availableInstanceIds: string[];
    selected: string[];
  } | null>(null);

  /** Resolved bench Pokémon DTOs for the active prompt — kept in component
   *  scope so the overlay template stays readable. */
  readonly benchSelectionTargets = computed<InPlayPokemonDTO[]>(() => {
    const prompt = this.benchSelectionPrompt();
    if (!prompt) return [];
    const opponentBench = this.opponentBoard()?.bench ?? [];
    return prompt.availableInstanceIds
      .map(id => opponentBench.find(p => p.instanceId === id))
      .filter((p): p is InPlayPokemonDTO => !!p);
  });

  /** Attach-energy prompt (Seafaring / Geomancy). Selected is parallel to
   *  energyCardIds — selected[i] is the bench instance that receives
   *  energyCardIds[i]. Repetitions are allowed ("in any way you like"). */
  readonly attachSelectionPrompt = signal<DiscardEnergyAttachPrompt | null>(null);

  readonly attachSelectionTargets = computed<InPlayPokemonDTO[]>(() => {
    const prompt = this.attachSelectionPrompt();
    if (!prompt) return [];
    const myBench = this.myBoard()?.bench ?? [];
    return prompt.availableInstanceIds
      .map(id => myBench.find(p => p.instanceId === id))
      .filter((p): p is InPlayPokemonDTO => !!p);
  });

  readonly isSetup = computed<boolean>(() => this.currentState() === 'SETUP');

  readonly iAmCoinFlipWinner = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null && state?.coinFlipWinnerId === uid;
  });

  /** Active reveal modal data (shown to the opponent of the mulligan player). */
  readonly mulliganRevealData = signal<{
    revealId: string;
    handCards: string[];
    mulliganCount: number;
    deadlineEpochMs: number;
  } | null>(null);

  /** Active waiting overlay data (shown to the player whose hand is being revealed). */
  readonly mulliganWaitingData = signal<{ deadlineEpochMs: number } | null>(null);

  /** True while any pre-game ceremony overlay is running (coin flip, mulligan, match start).
   *  Used to suppress action-buttons contextual panels that react to STATE_SYNC state
   *  independently of the EventSequencer, which would otherwise appear during animations. */
  readonly preCeremonyActive = computed<boolean>(() =>
    this.coinFlipOverlay.currentFlip() !== null ||
    this.mulliganCeremony.currentBanner() !== null ||
    this.matchStartOverlay.currentBanner() !== null ||
    this.mulliganRevealData() !== null ||
    this.mulliganWaitingData() !== null
  );

  readonly showGameOver = signal(false);
  readonly gameOverPayload = signal<{ winnerId: number; reason: string } | null>(null);
  readonly matchResult = signal<MatchResultPayload | null>(null);
  private victorySoundPlayed = false;
  readonly matchStarted = signal(false);
  readonly musicBlocked = signal(false);
  readonly musicEnabled = signal(localStorage.getItem('codemon_music_enabled') !== 'false');
  readonly musicVolume = signal(Number(localStorage.getItem('codemon_music_volume') ?? DEFAULT_MUSIC_VOLUME));
  readonly musicTrackId = signal<MusicTrackId>(validMusicTrackId(localStorage.getItem('codemon_music_track')));
  readonly damageBreakdownEnabled = signal(localStorage.getItem('codemon_damage_breakdown_enabled') !== 'false');
  readonly currentMusicTrack = computed(() =>
    MUSIC_TRACKS.find((track) => track.id === this.musicTrackId()) ?? MUSIC_TRACKS[0]
  );
  readonly musicTrackName = computed(() => this.currentMusicTrack().name);
  readonly canChangeMusicTrack = computed(() => MUSIC_TRACKS.length > 1);
  readonly matchIntroInfo = signal<MatchIntroInfo>({
    matchType: 'PVE',
    botDifficulty: null,
    opponentName: null,
    deckName: '',
  });
  readonly introModeLabel = computed(() => {
    const type = this.matchIntroInfo().matchType || this.gameState()?.matchType || this.translate.instant('LOBBY.MODE.PVE.TITLE');
    if (type === 'PVE') return this.translate.instant('PVE.TITLE');
    if (type === 'ROOM') return this.translate.instant('PRIVATE.TITLE');
    if (type === 'QUEUE') return this.translate.instant('RANKED.TITLE');
    return type;
  });

  readonly iConfirmedSetup = computed<boolean>(() => {
    const uid = this.myUserId();
    const ids = this.gameState()?.setupConfirmedPlayerIds ?? [];
    return uid !== null && ids.includes(uid);
  });

  readonly hasActive = computed<boolean>(() => this.myBoard()?.active != null);

  readonly benchSlotsRemaining = computed<number>(() =>
    5 - (this.myBoard()?.bench.length ?? 0)
  );

  readonly handHighlightMode = computed<'BASIC_POKEMON' | 'NONE'>(() => {
    if (!this.isSetup() || this.iConfirmedSetup()) return 'NONE';
    if (this.hasActive() && this.benchSlotsRemaining() === 0) return 'NONE';
    return 'BASIC_POKEMON';
  });

  /** Hand cards are interactive during my own setup, or on my turn in the main/attack phase.
   *  Blocked whenever a selection modal (bench targets, attach targets, switch) is open so
   *  the player can't accidentally trigger a second action mid-prompt. */
  readonly handPlayable = computed<boolean>(() => {
    if (this.megaEvolutionEndedTurn()) return false;
    if (this.benchSelectionPrompt()) return false;
    if (this.attachSelectionPrompt()) return false;
    if (this.energyMovePrompt()) return false;
    if (this.switchSelectionPrompt()) return false;
    if (this.isSetup()) return !this.iConfirmedSetup();
    return this.isMyTurn() && (this.currentState() === 'MAIN_PHASE' || this.currentState() === 'ATTACK_PHASE');
  });

  readonly selectedActivePokemon = signal<InPlayPokemonDTO | null>(null);

  readonly showSettings = signal(false);
  readonly chatToggleTick = signal(0);

  readonly myShuffleTrigger  = signal(0);
  readonly oppDrawTrigger    = signal(0);
  readonly oppShuffleTrigger = signal(0);
  readonly myDrawFlights = signal<DrawFlight[]>([]);
  readonly myPrizeFlights = signal<DrawFlight[]>([]);
  readonly stadiumSweep = signal<StadiumSweep | null>(null);
  readonly prizeCardIds = signal<Set<string>>(new Set());
  readonly flightLandedCardIds = signal<Set<string>>(new Set());

  /** Gaps the EventSequencer waits between combat events so each animation
   *  finishes (and the user can read it) before the next event mutates the
   *  same signal. Rule of thumb: sequencer_delay ≈ child anim duration + ~200ms
   *  of breathing room. Banners last ≥ sequencer_delay so they don't vanish
   *  before the next event arrives. */
  private static readonly ATTACK_ANIM_MS = 800;          // lunge ~700ms + respiro
  private static readonly ATTACK_ANNOUNCEMENT_MS = 1800; // relato legible antes de iniciar el golpe
  private static readonly DAMAGE_ANIM_MS = 1200;         // shake/flash ~1000ms + respiro
  private static readonly KO_ANIM_MS = 1400;             // fade/desat ~1100ms + pausa para registrar el KO
  private static readonly STATUS_TICK_ANIM_MS = 1300;    // floater ~1100ms + respiro entre ticks consecutivos
  private static readonly STATUS_APPLIED_ANIM_MS = 1400; // flash ~1200ms + pausa: aplicar status es importante
  private static readonly COMBAT_BANNER_MS = 8000;       // resultado persistente para jugadores nuevos

  static readonly TURN_ACTION_LIMIT_SECONDS = 90;
  static readonly TURN_LIMIT_SECONDS = 120;
  readonly turnSecondsLeft = signal<number>(GameBoardComponent.TURN_ACTION_LIMIT_SECONDS);
  private _timerHandle: ReturnType<typeof setInterval> | null = null;
  private _turnTimerKey: string | null = null;
  private _drawFlightHandles: ReturnType<typeof setTimeout>[] = [];
  private _stadiumSweepTimer: ReturnType<typeof setTimeout> | null = null;
  private _stadiumSweepId = 0;
  private _stadiumSweepInitialized = false;
  private _lastStadiumKey: string | null = null;
  private _drawFlightId = 0;
  private _nextAddFromPrize = false;
  private _lastHandSyncKey = '';
  private _lastHandIds: string[] = [];
  private _initialHandAnimationDone = false;
  /** True while the INITIAL_HAND_DEALT ceremony is animating cards into the hand
   *  (one flight at a time). `syncHandFromState` is suppressed during this window
   *  so the STATE_SYNC backlog can't refill the hand before the cards land. */
  private _initialDealRunning = false;
  /** True from the moment syncHandFromState first clears the hand expecting a
   *  ceremony, until either the ceremony dispatcher runs or the fallback timer
   *  fires. Covers the gap before `_initialDealRunning` is set — a second
   *  STATE_SYNC with the same hand would otherwise re-fill it via refreshHand. */
  private _awaitingInitialDeal = false;
  /** Resolvers waiting for the user to click "Start match" on the intro screen.
   *  Used by the INITIAL_HAND_DEALT dispatcher so the deal doesn't play behind
   *  the intro overlay. */
  private _matchStartResolvers: Array<() => void> = [];
  /** Number of initial-deal ceremonies that have already finished (max 2:
   *  player + opponent). The flag below drops to false after both. */
  private _initialDealsSeen = 0;
  /** Guard so the opponent-deal effect runs at most once per session. */
  private _oppInitialDealDone = false;
  /** Guard so the initial-hand prefetch only runs once per session. */
  private _initialHandPrefetched = false;
  /** True while the setup ceremony (initial deal of both players' hands) is in
   *  flight. Replay-mounters that react directly to gameState (the mulligan
   *  banner replay effect, the pendingMulliganReveals modal effect) gate on
   *  this so no banner/modal renders on top of the deal animation. Dropped to
   *  false once both INITIAL_HAND_DEALT events have animated, the fallback
   *  timer fires (reconnection), or the state has moved past SETUP. */
  private readonly _setupCeremonyActive = signal(true);
  private _lastClientReadySubPhase: string | null = null;
  private _lastAutoConfirmedDrawKey: string | null = null;
  readonly actionError = signal<string | null>(null);
  readonly actionFeedback = signal<string | null>(null);
  /** Transient combat banner (e.g. "Vine Whip · ×2 weakness"). Cleared after 2.2s. */
  readonly combatBanner = signal<string | null>(null);
  readonly damageBreakdown = signal<DamageBreakdown | null>(null);
  private damageBreakdownTick = 0;
  private lastAnnouncedAttackName = '';
  private lastAnnouncedAttackerName = '';
  readonly megaEvolutionEndedTurn = signal(false);
  readonly selectedBenchIndex = signal<number>(-1);

  private _pendingChargeAttackerId: string | null = null;
  private _pendingChargeDefenderId: string | null = null;
  private _chargeCleanup: (() => void) | null = null;

  /** Source of truth comes from the engine (ctx.isFirstTurnAttackBlocked), not from
   *  the turn number — only the player who goes first is blocked on their first turn. */
  readonly firstTurnAttackBlocked = computed<boolean>(
    () => (this.gameState()?.firstTurnAttackBlocked ?? false) && this.isMyTurn()
  );

  readonly activeAttacksEnabled = computed<boolean>(() => {
    const state = this.currentState();
    return this.isMyTurn()
      && (state === 'MAIN_PHASE' || state === 'ATTACK_PHASE')
      && !this.amIAwaitingReplacement()
      && !this.amIAwaitingPrize()
      && !this.amIAwaitingBenchSelection()
      && !this.benchSelectionPrompt()
      && !this.amIAwaitingSwitchSelection()
      && !this.switchSelectionPrompt()
      && !this.amIAwaitingEnergyMoveSelection()
      && !this.energyMovePrompt()
      && !this.gameFinished()
      && !!this.myBoard()?.active;
  });

  readonly prizesArray = computed<null[]>(() =>
    Array(this.myBoard()?.prizesCount ?? 0).fill(null)
  );

  readonly opponentHandArray = computed<null[]>(() =>
    Array(this.opponentBoard()?.handCount ?? 0).fill(null)
  );

  readonly myHand = signal<Card[]>([]);

  readonly myUnplayableItemIds = computed<Set<string>>(() => {
    const ids = this.myBoard()?.unplayableItemCardIds;
    return ids ? new Set(ids) : new Set();
  });

  readonly benchDropListIds = computed<string[]>(() => {
    const board = this.myBoard();
    const ids: string[] = [];
    const active = board?.active;
    ids.push(active ? `active-${active.instanceId}` : ACTIVE_DROP_ID);
    const bench = board?.bench ?? [];
    for (let i = 0; i < 5; i++) {
      const pokemon = bench[i];
      ids.push(pokemon ? `my-bench-${pokemon.instanceId}` : `my-bench-${i}`);
    }
    return ids;
  });

  readonly activeDropListId = computed<string>(() => {
    const active = this.myBoard()?.active;
    return active ? `active-${active.instanceId}` : ACTIVE_DROP_ID;
  });

  readonly handDropListIds = computed<string[]>(() => ['hand-zone']);

  readonly canDropOnActive = (card: Card, target: InPlayPokemonDTO | null): boolean =>
    this.resolveDropAction(card, 'active', target) !== null;

  readonly canDropOnBench = (card: Card, slotIndex: number): boolean => {
    const target = this.myBoard()?.bench[slotIndex] ?? null;
    return this.resolveDropAction(card, 'bench', target) !== null;
  };

  readonly pendingTargetAction = signal<{ card: Card; actionType: ActionType } | null>(null);
  readonly pendingOpponentTarget = signal<{ card: Card; actionType: ActionType } | null>(null);
  /** When a Trainer card needs the player to pick cards from their deck/discard
   * (Evosoda / Great Ball / Professor's Letter / Max Revive). */
  readonly pendingBrowserAction = signal<{
    card: Card;
    promptType: 'BROWSE_DECK' | 'BROWSE_DISCARD';
  } | null>(null);

  /** Modal config rendered when pendingBrowserAction is set; null while cards are
   * being fetched from CardService. */
  readonly browserConfig = signal<DeckDiscardBrowserConfig | null>(null);

  /** Set while an attack like Illumise's Pheromotion waits for the player to
   * pick a card from the deck snapshot the BE sent. When set, the browser
   * modal is rendered in deck-search mode and onBrowserConfirmed routes the
   * selection through SELECT_DECK_SEARCH_TARGET instead of PLAY_ITEM. */
  readonly deckSearchPrompt = signal<{
    attackName: string;
    requiredType: string;
    requiredSupertype: string;
    eligibleCardIds: string[];
  } | null>(null);

  private buildBrowserConfig(card: Card, sourceCards: Card[]): DeckDiscardBrowserConfig | null {
    const name = (card.name ?? '').toLowerCase();
    const previews: BrowserCardPreview[] = sourceCards.map((c, i) => ({
      cardId: c.id,
      instanceKey: `${c.id}:${i}`,
      name: c.name,
      imageUrl: c.imageSmallUrl,
      supertype: c.supertype,
      subtypes: c.subtypes ?? [],
      eligible: true,
    }));

    const t = (key: string) => this.translate.instant(key);

    if (name === 'evosoda') {
      previews.forEach((p) => {
        p.eligible = p.supertype === 'Pokémon'
          && (p.subtypes.includes('Stage 1')
            || p.subtypes.includes('Stage 2')
            || p.subtypes.includes('MEGA'));
      });
      return {
        title: t('GAME.MODAL.EVOSODA_TITLE'),
        subtitle: t('GAME.MODAL.EVOSODA_SUBTITLE'),
        cards: previews,
        maxSelectable: 1,
        confirmLabel: t('GAME.MODAL.TAKE'),
        allowSkip: true,
      };
    }
    if (name === 'great ball') {
      previews.forEach((p) => { p.eligible = p.supertype === 'Pokémon'; });
      return {
        title: t('GAME.MODAL.GREAT_BALL_TITLE'),
        subtitle: t('GAME.MODAL.GREAT_BALL_SUBTITLE'),
        cards: previews,
        maxSelectable: 1,
        confirmLabel: t('GAME.MODAL.TAKE'),
        allowSkip: true,
      };
    }
    if (name === "professor's letter") {
      previews.forEach((p) => {
        p.eligible = p.supertype === 'Energy' && (p.subtypes ?? []).includes('Basic');
      });
      const hasEligible = previews.some((p) => p.eligible);
      return {
        title: t('GAME.MODAL.PROFESSORS_LETTER_TITLE'),
        subtitle: hasEligible
          ? t('GAME.MODAL.PROFESSORS_LETTER_SUBTITLE')
          : t('GAME.MODAL.PROFESSORS_LETTER_SUBTITLE_EMPTY'),
        cards: hasEligible ? previews : [],
        maxSelectable: 2,
        confirmLabel: t('GAME.MODAL.TAKE'),
        allowSkip: true,
      };
    }
    if (name === 'max revive') {
      previews.forEach((p) => { p.eligible = p.supertype === 'Pokémon'; });
      return {
        title: t('GAME.MODAL.MAX_REVIVE_TITLE'),
        subtitle: t('GAME.MODAL.MAX_REVIVE_SUBTITLE'),
        cards: previews,
        maxSelectable: 1,
        confirmLabel: t('GAME.MODAL.REVIVE'),
        allowSkip: false,
      };
    }
    return null;
  }

  private openBrowserFor(card: Card, promptType: 'BROWSE_DECK' | 'BROWSE_DISCARD'): void {
    const myBoard = this.myBoard();
    if (!myBoard) return;
    const name = (card.name ?? '').toLowerCase();

    let cardIds: string[];
    if (promptType === 'BROWSE_DISCARD') {
      cardIds = [...(myBoard.discardPile ?? [])];
    } else {
      const deck = myBoard.deck ?? [];
      // Great Ball peeks the top 7 (in order); other deck browsers see the full deck.
      cardIds = name === 'great ball' ? deck.slice(0, 7) : [...deck];
    }

    if (cardIds.length === 0) {
      // Nothing to choose from — send empty selection (BE will skip / shuffle).
      this.onAction({
        type: ActionType.PLAY_ITEM,
        cardId: card.id,
        extra: { selectedCardIds: [] },
      });
      this.pendingBrowserAction.set(null);
      return;
    }

    const resolved = new Map<string, Card>();
    const finish = () => {
      // Preserve original cardId order (important for Great Ball).
      const ordered = cardIds.map((id) => resolved.get(id)).filter((c): c is Card => !!c);
      const cfg = this.buildBrowserConfig(card, ordered);
      if (cfg) this.browserConfig.set(cfg);
      else this.pendingBrowserAction.set(null);
    };

    let pending = cardIds.length;
    cardIds.forEach((id) => {
      this.cardService.getCardById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (c) => { resolved.set(id, c); if (--pending === 0) finish(); },
        error: () => {                    if (--pending === 0) finish(); },
      });
    });
  }

  onBrowserConfirmed(selectedIds: string[]): void {
    // Deck-search prompt (attack effect) takes precedence over item-play
    // browsing: the BE is paused on awaitingDeckSearchSelection and the only
    // valid action is SELECT_DECK_SEARCH_TARGET.
    const search = this.deckSearchPrompt();
    if (search) {
      const chosen = selectedIds[0] ?? '';
      this.onAction({
        type: ActionType.SELECT_DECK_SEARCH_TARGET,
        cardId: chosen,
      });
      this.deckSearchPrompt.set(null);
      this.browserConfig.set(null);
      return;
    }
    const pending = this.pendingBrowserAction();
    if (!pending) return;
    this.onAction({
      type: ActionType.PLAY_ITEM,
      cardId: pending.card.id,
      extra: { selectedCardIds: selectedIds },
    });
    this.pendingBrowserAction.set(null);
    this.browserConfig.set(null);
  }

  cancelBrowser(): void {
    // Cancelling a deck-search browser still resolves the pause: we send an
    // empty selection so the BE shuffles and continues (the official Pheromotion
    // text says "Shuffle your deck afterward" unconditionally). Without this,
    // closing the modal would strand the turn.
    if (this.deckSearchPrompt() !== null) {
      this.onAction({ type: ActionType.SELECT_DECK_SEARCH_TARGET, cardId: '' });
      this.deckSearchPrompt.set(null);
      this.browserConfig.set(null);
      return;
    }
    this.pendingBrowserAction.set(null);
    this.browserConfig.set(null);
  }

  /** Builds the deck-search browser config: shows full deck, only eligible
   * cards (the BE-filtered subset) are selectable. */
  private openDeckSearchBrowser(eligibleCardIds: string[]): void {
    const prompt = this.deckSearchPrompt();
    if (!prompt) return;
    const deck = this.myBoard()?.deck ?? [];
    // Show the whole deck so the player has context, but only the eligible
    // subset is marked selectable. Falls back to just the eligible list if
    // the deck snapshot is empty (defensive — shouldn't happen in normal flow).
    const visibleIds = deck.length > 0 ? [...deck] : eligibleCardIds;
    if (visibleIds.length === 0) return;

    const eligibleSet = new Set(eligibleCardIds);
    const resolved = new Map<string, Card>();
    const finish = () => {
      const ordered = visibleIds
        .map((id) => resolved.get(id))
        .filter((c): c is Card => !!c);
      const previews: BrowserCardPreview[] = ordered.map((c, i) => ({
        cardId: c.id,
        instanceKey: `${c.id}:${i}`,
        name: c.name,
        imageUrl: c.imageSmallUrl,
        supertype: c.supertype,
        subtypes: c.subtypes ?? [],
        eligible: eligibleSet.has(c.id),
      }));
      const t = (key: string, params?: Record<string, unknown>) =>
        this.translate.instant(key, params);
      const subtitleKey = prompt.requiredType
        ? 'GAME.MODAL.DECK_SEARCH_SUBTITLE_TYPED'
        : 'GAME.MODAL.DECK_SEARCH_SUBTITLE';
      this.browserConfig.set({
        title: t('GAME.MODAL.DECK_SEARCH_TITLE', { attack: prompt.attackName }),
        subtitle: t(subtitleKey, { type: prompt.requiredType }),
        cards: previews,
        maxSelectable: 1,
        confirmLabel: t('GAME.MODAL.TAKE'),
        allowSkip: true,
      });
    };

    let pendingCount = visibleIds.length;
    visibleIds.forEach((id) => {
      this.cardService.getCardById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (c) => { resolved.set(id, c); if (--pendingCount === 0) finish(); },
        error: () => {                       if (--pendingCount === 0) finish(); },
      });
    });
  }

  readonly activeDropId = ACTIVE_DROP_ID;

  readonly zoomCardId = signal<string | null>(null);
  readonly zoomPokemonData = signal<InPlayPokemonDTO | null>(null);

  readonly discardInspector = signal<{ pile: readonly string[]; side: 'player' | 'opponent' } | null>(null);

  readonly energyIconUrl = energyIconUrl;

  onSettingsGear(): void { this.showSettings.set(true); }
  onSettingsClose(): void { this.showSettings.set(false); }
  onSettingsConcede(): void { this.onAction({ type: ActionType.CONCEDE }); }

  statusLabel(s: string): string {
    switch (s) {
      case 'POISONED': return 'PSN';
      case 'BURNED': return 'BRN';
      case 'PARALYZED': return 'PAR';
      case 'ASLEEP': return 'SLP';
      case 'CONFUSED': return 'CNF';
      default: return s.substring(0, 3).toUpperCase();
    }
  }
  onSettingsToggleChat(): void { this.chatToggleTick.update(n => n + 1); }
  onSettingsExit(): void { this.lobbyTransition.navigateToLobby(); }

  onBoardClick(event: MouseEvent): void {
    const target = event.target as HTMLElement | null;
    const button = target?.closest('button');
    if (!button || !event.currentTarget || !(event.currentTarget as HTMLElement).contains(button)) return;
    this.playButtonClickSound();
  }

  private playButtonClickSound(): void {
    this.buttonClickSound.currentTime = 0;
    this.buttonClickSound.volume = 0.5;
    this.buttonClickSound.play().catch(() => {
      // The first browser interaction may still be blocked in some contexts.
    });
  }

  private playAttackHitSound(): void {
    this.attackHitSound.currentTime = 0;
    this.attackHitSound.volume = 0.46;
    this.attackHitSound.play().catch(() => {
      // The first browser interaction may still be blocked in some contexts.
    });
  }

  private playEnergyAttachSound(): void {
    this.energyAttachSound.currentTime = 0;
    this.energyAttachSound.volume = 0.42;
    this.energyAttachSound.play().catch(() => {
      // The first browser interaction may still be blocked in some contexts.
    });
  }

  private playPrizeTakenSound(): void {
    this.prizeTakenSound.currentTime = 0;
    this.prizeTakenSound.volume = 0.46;
    this.prizeTakenSound.play().catch(() => {
      // The first browser interaction may still be blocked in some contexts.
    });
  }

  private playEvolutionSound(): void {
    this.evolutionSound.currentTime = 0;
    this.evolutionSound.volume = 0.48;
    this.evolutionSound.play().catch(() => {
      // The first browser interaction may still be blocked in some contexts.
    });
  }

  private playMulliganSound(): void {
    this.mulliganSound.currentTime = 0;
    this.mulliganSound.volume = 0.55;
    this.mulliganSound.play().catch(() => {
      /* audio may be blocked until first user interaction */
    });
  }

  private playVictorySound(): void {
    const track = VICTORY_TRACKS[Math.floor(Math.random() * VICTORY_TRACKS.length)];
    this.battleMusic.pause();
    this.victorySound.pause();
    this.victorySound.src = track;
    this.victorySound.currentTime = 0;
    this.victorySound.loop = false;
    this.victorySound.volume = 0.55;
    this.victorySound.play().catch(() => {
      // The match-start interaction should usually unlock audio, but keep this non-fatal.
    });
  }

  startMatch(): void {
    this.matchStarted.set(true);
    this.musicBlocked.set(false);
    // Drain anything waiting on the intro screen (INITIAL_HAND_DEALT dispatcher).
    const resolvers = this._matchStartResolvers.splice(0);
    for (const r of resolvers) r();
    if (!this.musicEnabled()) return;
    this.playBattleMusic();
  }

  /** Resolves when the user has clicked "Start match" (i.e. `matchStarted=true`).
   *  Used by the initial-deal ceremony so the flights don't play behind the intro
   *  overlay; subsequent setup events stay queued in the sequencer until then. */
  private waitForMatchStart(): Promise<void> {
    if (this.matchStarted()) return Promise.resolve();
    return new Promise<void>(resolve => this._matchStartResolvers.push(resolve));
  }

  onMusicEnabledChange(enabled: boolean): void {
    this.musicEnabled.set(enabled);
    localStorage.setItem('codemon_music_enabled', String(enabled));
    this.musicBlocked.set(false);

    if (!enabled) {
      this.battleMusic.pause();
      return;
    }

    if (this.matchStarted()) {
      this.playBattleMusic();
    }
  }

  onMusicVolumeChange(volume: number): void {
    const clamped = Math.max(0, Math.min(100, volume));
    this.musicVolume.set(clamped);
    localStorage.setItem('codemon_music_volume', String(clamped));
    this.battleMusic.volume = this.musicGain(clamped);
  }

  onDamageBreakdownEnabledChange(enabled: boolean): void {
    this.damageBreakdownEnabled.set(enabled);
    localStorage.setItem('codemon_damage_breakdown_enabled', String(enabled));
    this.combatBanner.set(null);
    if (!enabled) {
      this.damageBreakdown.set(null);
      this.stopAttackChargeEffect();
      this._pendingChargeAttackerId = null;
      this._pendingChargeDefenderId = null;
    }
  }

  private musicGain(volume: number): number {
    const normalized = Math.max(0, Math.min(100, volume)) / 100;
    return normalized * normalized * MAX_MUSIC_GAIN;
  }

  onPreviousMusicTrack(): void {
    this.changeMusicTrack(-1);
  }

  onNextMusicTrack(): void {
    this.changeMusicTrack(1);
  }

  private changeMusicTrack(direction: -1 | 1): void {
    if (MUSIC_TRACKS.length <= 1) return;

    const currentIndex = MUSIC_TRACKS.findIndex((track) => track.id === this.musicTrackId());
    const nextIndex = (currentIndex + direction + MUSIC_TRACKS.length) % MUSIC_TRACKS.length;
    const nextTrack = MUSIC_TRACKS[nextIndex];
    this.musicTrackId.set(nextTrack.id);
    localStorage.setItem('codemon_music_track', nextTrack.id);

    const shouldPlay = this.matchStarted() && this.musicEnabled();
    this.battleMusic.pause();
    this.battleMusic.src = nextTrack.src;
    this.battleMusic.currentTime = 0;
    this.battleMusic.loop = true;
    this.battleMusic.volume = this.musicGain(this.musicVolume());
    if (shouldPlay) this.playBattleMusic();
  }

  private playBattleMusic(): void {
    const track = this.currentMusicTrack();
    if (!this.battleMusic.src.endsWith(track.src)) {
      this.battleMusic.src = track.src;
      this.battleMusic.currentTime = 0;
    }
    this.battleMusic.loop = true;
    this.battleMusic.volume = this.musicGain(this.musicVolume());
    this.battleMusic.play().catch(() => {
      this.musicBlocked.set(true);
    });
  }

  onZoomCard(event: string | { cardId: string; pokemon: InPlayPokemonDTO }): void {
    if (typeof event === 'string') {
      this.zoomCardId.set(event);
      this.zoomPokemonData.set(null);
    } else {
      this.zoomCardId.set(event.cardId);
      this.zoomPokemonData.set(event.pokemon);
    }
  }

  closeZoom(): void {
    this.zoomCardId.set(null);
    this.zoomPokemonData.set(null);
  }

  openDiscardInspector(side: 'player' | 'opponent'): void {
    const pile = side === 'player'
      ? (this.myBoard()?.discardPile ?? [])
      : (this.opponentBoard()?.discardPile ?? []);
    this.discardInspector.set({ pile, side });
  }

  closeDiscardInspector(): void {
    this.discardInspector.set(null);
  }

  constructor() {
    // Visible turn countdown: use the 90s hard turn deadline. The separate
    // 120s anti-stall timeout remains server-side and drives 3/3 concession.
    effect(() => {
      const state = this.gameState();
      this._resetTimer(
        state ? `${state.currentTurnPlayerId}:${state.turnNumber}` : null,
        state?.turnActionDeadlineAt ?? null,
        state?.turnStartedAt ?? null,
        Number(state?.turnActionLimitSeconds ?? GameBoardComponent.TURN_ACTION_LIMIT_SECONDS),
      );
    });

    effect(() => {
      const state = this.gameState();
      if (state) this.autoConfirmDrawIfNeeded(state);
    });
    effect(() => {
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      this.syncHandFromState(state, uid);
    });
    effect(() => {
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      const cardId = state.activeStadiumCardId ?? null;
      const ownerId = state.activeStadiumOwnerId ?? null;
      const key = cardId && ownerId != null ? `${ownerId}:${cardId}` : null;
      if (!this._stadiumSweepInitialized) {
        this._stadiumSweepInitialized = true;
        this._lastStadiumKey = key;
        return;
      }
      if (key === this._lastStadiumKey) return;
      this._lastStadiumKey = key;
      if (!cardId || ownerId == null) return;
      this.queueStadiumSweep(ownerId === uid ? 'player' : 'opponent');
    });
    effect(() => {
      const selected = this.selectedActivePokemon();
      const active = this.myBoard()?.active ?? null;
      if (!selected) return;
      if (!active || active.instanceId !== selected.instanceId || active.currentHp <= 0) {
        this.selectedActivePokemon.set(null);
      }
    });
    effect(() => {
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      const restored = energyMovePromptFromState(state, uid);
      if (restored) {
        const current = untracked(() => this.energyMovePrompt());
        if (!current || current.attackName !== restored.attackName) {
          this.energyMovePrompt.set(restored);
        }
      } else if (untracked(() => this.energyMovePrompt()) !== null) {
        this.energyMovePrompt.set(null);
      }
    });
    effect(() => {
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      const restored = discardEnergyAttachPromptFromState(state, uid);
      const current = untracked(() => this.attachSelectionPrompt());
      if (restored) {
        if (!current || current.attackName !== restored.attackName
            || current.energyCardIds.join('|') !== restored.energyCardIds.join('|')) {
          this.attachSelectionPrompt.set(restored);
        }
      } else if (current !== null) {
        this.attachSelectionPrompt.set(null);
      }
    });
    effect(() => {
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      const pending = state.pendingDeckSearch;
      if (!state.awaitingDeckSearchSelection || state.awaitingDeckSearchPlayerId !== uid || !pending) {
        if (untracked(() => this.deckSearchPrompt()) !== null) {
          this.deckSearchPrompt.set(null);
          this.browserConfig.set(null);
        }
        return;
      }

      const eligibleCardIds = pending.eligibleCardIds.map(id => String(id));
      const restored = {
        attackName: pending.attackName,
        requiredType: pending.requiredType ?? '',
        requiredSupertype: pending.requiredSupertype ?? 'Pokémon',
        eligibleCardIds,
      };
      const current = untracked(() => this.deckSearchPrompt());
      const samePrompt = current
        && current.attackName === restored.attackName
        && current.requiredType === restored.requiredType
        && current.requiredSupertype === restored.requiredSupertype
        && current.eligibleCardIds.join('|') === restored.eligibleCardIds.join('|');
      if (samePrompt && untracked(() => this.browserConfig()) !== null) return;

      this.deckSearchPrompt.set(restored);
      this.openDeckSearchBrowser(eligibleCardIds);
    });
    // Navigate away only if game finished without a GAME_OVER event (e.g. reconnect to finished game).
    // STATE_SYNC is applied immediately, but GAME_OVER goes through the event sequencer with animation
    // delays. If GAME_OVER is already in the WS queue we know the modal will fire once the sequencer
    // drains — don't navigate to lobby in that window or the user misses the winner screen.
    effect(() => {
      if (this.gameFinished() && !this.gameOverPayload()) {
        this.gameService.clearActiveGame();
        const hasPendingGameOver = this.wsService
          .events()
          .some((e) => e.eventType === 'GAME_OVER');
        if (hasPendingGameOver) return;
        this.lobbyTransition.navigateToLobby();
      }
    });
    // Surface combat feedback: attack announcement + damage modifiers as a transient banner.
    // combatBanner is now driven directly from the sequenced dispatcher
    // (`showCombatBanner`), not from race-prone effects on the raw signals.

    this.eventSequencer.setDispatcher((event, context) => this.handleGameEvent(event, context));

    effect(() => {
      const events = this.wsService.events();
      if (this._processedEventCount > events.length) this._processedEventCount = 0;
      const pending = events.slice(this._processedEventCount);
      this._processedEventCount = events.length;
      for (const event of pending) this.eventSequencer.enqueue(event);
    });

    effect(() => {
      if (!this.isMyTurn()) this.megaEvolutionEndedTurn.set(false);
    });

    // GSAP iter 3 — fly a card-back from opponent deck to opponent hand-count
    // each time they draw. The deck pulse alone left the player guessing what
    // happened on the other side of the table.
    effect(() => {
      const trigger = this.oppDrawTrigger();
      if (trigger === 0) return;
      this.triggerOpponentDrawFlight();
    });

    // Warm the card cache for my initial hand while the intro overlay is up.
    // `cardService.getCardById` is shareReplay-backed, so by the time the user
    // clicks "Start match" the 7 cards' images are already in memory and the
    // deal animation starts without fetch latency. Without this, a slow fetch
    // delayed (or partially aborted) the per-card flights.
    effect(() => {
      if (this._initialHandPrefetched) return;
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      if (state.currentStateName !== 'SETUP') return;
      const board = state.player1.userId === uid ? state.player1 : state.player2;
      const hand = board.hand ?? [];
      if (hand.length === 0) return;
      this._initialHandPrefetched = true;
      hand.forEach(id => this.cardService.getCardById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({ error: () => {} }));
    });

    // Opponent initial-deal ceremony. CARD_DRAWN events for the rival are
    // private to them so the FE never sees them; INITIAL_HAND_DEALT is broadcast
    // public but emitted before STOMP is subscribed. Drive the rival's deal
    // animation from STATE_SYNC instead: when their handCount transitions from
    // 0 to N (≤7) while we're still in SETUP with no setup confirmations yet,
    // fly N card-backs from their deck to their hand.
    effect(() => {
      const state = this.gameState();
      if (!state) return;
      if (this._oppInitialDealDone) return;
      if (state.currentStateName !== 'SETUP') { this._oppInitialDealDone = true; return; }
      if ((state.setupConfirmedPlayerIds?.length ?? 0) > 0) { this._oppInitialDealDone = true; return; }
      const count = this.opponentBoard()?.handCount ?? 0;
      if (count === 0) return;
      this._oppInitialDealDone = true;
      void this.runInitialDealForOpponent(Math.min(count, 7));
    });

    // GSAP iter 6 — prize setup flights. When prizesCount transitions from 0
    // to N (match start, after both players confirm setup), fly N card-backs
    // from each side's deck to the corresponding prize stack with stagger.
    effect(() => {
      const state = this.gameState();
      if (!state) return;
      const count = this.myBoard()?.prizesCount ?? 0;
      if (!this._myPrizesInitialized) {
        this._myPrizesInitialized = true;
        this._myPrizesCountSeen = count;
        return;
      }
      if (count > this._myPrizesCountSeen && this._myPrizesCountSeen === 0) {
        this.triggerPrizesSetupFlights('player', count);
      }
      this._myPrizesCountSeen = count;
    });

    effect(() => {
      const state = this.gameState();
      if (!state) return;
      const count = this.opponentBoard()?.prizesCount ?? 0;
      if (!this._oppPrizesInitialized) {
        this._oppPrizesInitialized = true;
        this._oppPrizesCountSeen = count;
        return;
      }
      if (count > this._oppPrizesCountSeen && this._oppPrizesCountSeen === 0) {
        this.triggerPrizesSetupFlights('opponent', count);
      }
      this._oppPrizesCountSeen = count;
    });

    // Replay mulligan ceremony from the initial state snapshot. MULLIGAN events
    // are emitted at game creation, *before* the FE subscribes — they're lost
    // on the wire. GameStateDTO.mulliganCounts is persisted server-side so any
    // client connecting before turn 1 begins still sees the ceremony. Gated by
    // turnNumber to avoid replaying on mid-match reload.
    effect(() => {
      if (this._mulliganReplayed) return;
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      if (state.turnNumber > 0) {
        // Game past setup — skip replay; the user has moved on.
        this._mulliganReplayed = true;
        return;
      }
      // Don't mount the mulligan banner on top of the initial deal animation.
      if (this._setupCeremonyActive()) return;
      const counts = state.mulliganCounts;
      if (!counts) return;
      const entries = Object.entries(counts).filter(([, n]) => (n as number) > 0);
      if (entries.length === 0) return;
      this._mulliganReplayed = true;
      // If only one player mulliganed, the opponent draws that many extras
      // (single-player path). If both, it was the silent path with no extras.
      const playerIds = entries.map(([id]) => Number(id));
      const onlyOne = playerIds.length === 1;
      for (const [pidStr, n] of entries) {
        const pid = Number(pidStr);
        const count = n as number;
        this.mulliganCeremony.enqueue({
          side: pid === uid ? 'player' : 'opponent',
          count,
          extra: onlyOne ? count : 0,
        });
      }
    });

    // Snapshot replay: if we reconnect while a mulligan reveal is still pending,
    // mount modal/overlay so the user can still interact (using the original
    // server deadline — the BE does not restart the timer on reconnect).
    effect(() => {
      if (this._mulliganRevealReplayed) return;
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      if (state.turnNumber > 0) { this._mulliganRevealReplayed = true; return; }
      // Don't mount the reveal modal on top of the initial deal animation.
      if (this._setupCeremonyActive()) return;
      const reveals = state.pendingMulliganReveals;
      if (!reveals?.length) return;
      this._mulliganRevealReplayed = true;

      const myReveal = reveals.find((r: PendingMulliganRevealDTO) => r.playerId === uid);
      const oppReveal = reveals.find((r: PendingMulliganRevealDTO) => r.playerId !== uid);

      if (myReveal) {
        this.mulliganWaitingData.set({ deadlineEpochMs: myReveal.deadlineEpochMs });
        clearTimeout(this._mulliganRevealTimer);
        const msLeft = Math.max(0, myReveal.deadlineEpochMs - Date.now());
        this._mulliganRevealTimer = setTimeout(() => this.mulliganWaitingData.set(null), msLeft + 500);
      }
      if (oppReveal?.handCards) {
        this.mulliganRevealData.set({
          revealId: oppReveal.revealId,
          handCards: oppReveal.handCards,
          mulliganCount: oppReveal.mulliganCount,
          deadlineEpochMs: oppReveal.deadlineEpochMs,
        });
        this.schedulePveMulliganRevealAutoAck(oppReveal.revealId);
      }
    });

    // CLIENT_READY handshake: after the deal ceremony finishes and the BE is
    // waiting for both clients (AWAITING_CLIENT_READY), notify the server so it
    // knows the FE is subscribed and ready to receive MULLIGAN_REVEAL events.
    effect(() => {
      if (this._setupCeremonyActive()) return;
      const state = this.gameState();
      if (!state || state.turnNumber > 0) return;
      if (state.setupSubPhase === 'AWAITING_CLIENT_READY'
          && this._lastClientReadySubPhase !== 'AWAITING_CLIENT_READY') {
        this._lastClientReadySubPhase = 'AWAITING_CLIENT_READY';
        this.gameService.processAction(this.gameId, { type: ActionType.CLIENT_READY }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
      } else if (state.setupSubPhase !== 'AWAITING_CLIENT_READY') {
        this._lastClientReadySubPhase = state.setupSubPhase ?? null;
      }
    });

    // Auto-resolve the MULLIGAN_REVEAL Promise as soon as the BE confirms the
    // ack (e.g. the PVE bot auto-ACKs the human's reveal in milliseconds).
    // Without this, the EventSequencer waits the full 30s fallback timer even
    // though the BE already advanced past MULLIGAN_REVEAL_PENDING.
    effect(() => {
      if (!this._mulliganRevealResolve) return;
      const state = this.gameState();
      const uid = this.myUserId();
      if (!state || uid === null) return;
      const activeRevealId = this.mulliganRevealData()?.revealId;
      const stillPending = state.setupSubPhase === 'MULLIGAN_REVEAL_PENDING'
        && (state.pendingMulliganReveals ?? []).some(r =>
          r.playerId === uid || (activeRevealId != null && r.revealId === activeRevealId));
      if (stillPending) return;
      clearTimeout(this._mulliganRevealTimer);
      this.clearMulliganRevealAutoAckTimer();
      this.mulliganRevealData.set(null);
      this.mulliganWaitingData.set(null);
      this._mulliganRevealResolve();
      this._mulliganRevealResolve = undefined;
    });
  }

  /**
   * Dispatched by the EventSequencer. Returns a Promise for events that own
   * the player's focus (overlays/banners) — the sequencer awaits it so the
   * next event can't mount its overlay on top. Fire-and-forget events (sounds,
   * projectiles, draw triggers) return void and don't hold the queue.
   */
  private handleGameEvent(event: GameEvent, context: EventDispatchContext): Promise<void> | void {
    const p = event.payload;

    switch (event.eventType) {
      case 'STATE_SYNC':
        this.wsService.applyStateSync(event);
        return;

      case 'ENERGY_ATTACHED':
        this.playEnergyAttachSound();
        return;

      case 'POKEMON_EVOLVED':
        this.playEvolutionSound();
        return;

      case 'POKEMON_KO':
        this.wsService.applyKO(event);
        return this.delay(GameBoardComponent.KO_ANIM_MS);

      case 'ACTIVE_REPLACED': {
        // Animate the incoming bench pokemon flying to the active slot.
        // STATE_SYNC hasn't applied yet at this point, so the bench still
        // contains the replacement — we can find its element and position.
        const replacedForPlayer = Number(p['playerId'] ?? 0);
        const newActiveInstanceId = String(p['newActiveInstanceId'] ?? '');
        const isMe = replacedForPlayer === this.myUserId();
        // For self-initiated swaps (retreat / KO replace / select switch) the
        // optimistic predictor already moved the pokemon out of the bench, so
        // the flight was started up-front in onAction. Skip the duplicate.
        if (isMe && this._benchActiveFlightFired.delete(newActiveInstanceId)) {
          return this.delay(450);
        }
        const board = isMe ? this.myBoard() : this.opponentBoard();
        const pokemon = board?.bench.find(b => b?.instanceId === newActiveInstanceId) ?? null;
        const fromEl = document.getElementById(
          isMe ? `my-bench-${newActiveInstanceId}` : `opp-bench-${newActiveInstanceId}`
        );
        const toEl: HTMLElement | null = isMe
          ? (this.myActiveAnchor?.nativeElement ?? null)
          : document.getElementById('opp-active-drop');
        if (fromEl && toEl && pokemon) {
          void this.cardFlight.flyCardArc({
            fromRect: fromEl.getBoundingClientRect(),
            toRect: toEl.getBoundingClientRect(),
            cardImageUrl: `/api/cards/${pokemon.cardId}/image/small`,
            arcPeakPx: 60,
            durationS: 0.4,
            landingBounce: true,
          });
        }
        return this.delay(450);
      }

      case 'ATTACK_DECLARED': {
        const attackerId = String(p['attackerId'] ?? '');
        const defenderId = String(p['defenderId'] ?? '');
        const attackName = String(p['attackName'] ?? '');
        // Self-targeted heal attacks (e.g. Corsola's Refresh) shouldn't fire a
        // projectile at the opponent — the BE still emits a defenderId on every
        // ATTACK_DECLARED, but the attack never touches the opponent. Detect by
        // looking at the attacker's attack definition: no base damage + text
        // mentioning "from this Pokémon" is the canonical heal-self wording.
        const selfTargeted = this.isSelfTargetedAttack(attackerId, attackName);
        return this.playAttackSequence(event, attackerId, defenderId, attackName, selfTargeted);
      }

      case 'POKEMON_HEALED': {
        this.damageBreakdown.set(null);
        this.wsService.applyHeal(event);
        const amount = Number(p['amount'] ?? 0);
        if (amount > 0) {
          this.showCombatOutcome(this.translate.instant('GAME.BOARD.COMBAT_HEAL_ACTION', {
            pokemon: this.lastAnnouncedAttackerName,
            action: this.lastAnnouncedAttackName,
            amount,
          }));
        }
        return this.delay(GameBoardComponent.DAMAGE_ANIM_MS);
      }

      case 'DAMAGE_DEALT': {
        const pairedKO = this.consumeFollowingKO(event, context, String(p['defenderId'] ?? ''));
        const finalDamage = Number(p['finalDamage'] ?? 0);
        const isSelfDamage = Boolean(p['selfDamage']);
        const tags: string[] = [];
        if (p['weaknessApplied']) tags.push(this.translate.instant('GAME.BOARD.WEAKNESS_X2'));
        if (p['resistanceApplied']) tags.push(this.translate.instant('GAME.BOARD.RESISTANCE_MINUS_20'));
        if (isSelfDamage) {
          const causeKey = this.selfDamageCauseLabelKey(String(p['selfDamageCause'] ?? ''));
          tags.push(this.translate.instant(causeKey));
        } else if (p['direct']) {
          tags.push(this.translate.instant('GAME.BOARD.DIRECT_DAMAGE'));
        }
        return this.playDamageSequence(event, finalDamage, tags, pairedKO);
      }

      case 'BETWEEN_TURNS_DAMAGE': {
        this.wsService.applyStatusTick(event);
        const pairedKO = this.consumeFollowingKO(event, context, String(p['targetInstanceId'] ?? ''));
        const amount = Number(p['amount'] ?? 0);
        return amount > 0
          ? this.playDamageSequence(event, amount, [String(p['source'] ?? '')], pairedKO, false)
          : undefined;
      }

      case 'STATUS_APPLIED': {
        this.wsService.applyStatusApplied(event);
        const condition = String(p['condition'] ?? '');
        return this.delay(GameBoardComponent.STATUS_APPLIED_ANIM_MS).then(() => {
          this.showCombatOutcome(this.translate.instant('GAME.BOARD.COMBAT_STATUS_RESULT', {
            condition: this.translate.instant(`GAME.STATUS.${condition}`),
          }));
        });
      }

      case 'TRAINER_PLAYED': {
        const cardId = String(p['cardId'] ?? '');
        const playerId = p['playerId'] as number | undefined;
        if (!cardId || playerId == null) return;
        return this.trainerPlayOverlay.enqueueAndWait({
          cardId,
          side: playerId === this.myUserId() ? 'me' : 'opponent',
        });
      }

      case 'PRIZE_TAKEN':
        if (p['playerId'] === this.myUserId()) this.playPrizeTakenSound();
        return;

      case 'BENCH_TARGETS_REQUESTED': {
        const playerId = p['playerId'] as number | undefined;
        if (playerId !== this.myUserId()) return;
        const rawIds = (p['availableInstanceIds'] as unknown[] | undefined) ?? [];
        this.benchSelectionPrompt.set({
          attackName: String(p['attackName'] ?? ''),
          amount: Number(p['amount'] ?? 0),
          count: Number(p['count'] ?? 1),
          availableInstanceIds: rawIds.map(id => String(id)),
          selected: [],
        });
        return;
      }

      case 'ATTACH_ENERGY_TARGETS_REQUESTED': {
        const playerId = p['playerId'] as number | undefined;
        if (playerId !== this.myUserId()) return;
        const rawIds = (p['availableInstanceIds'] as unknown[] | undefined) ?? [];
        const energyCardIds = (p['energyCardIds'] as unknown[] | undefined) ?? [];
        this.attachSelectionPrompt.set({
          attackName: String(p['attackName'] ?? ''),
          energyType: String(p['energyType'] ?? 'ANY'),
          count: Number(p['count'] ?? 0),
          headsCount: Number(p['headsCount'] ?? 0),
          selectionMode: p['selectionMode'] === 'FIXED' ? 'FIXED' : 'COIN_FLIP',
          energyCardIds: energyCardIds.map(id => String(id)),
          availableInstanceIds: rawIds.map(id => String(id)),
          distinctTargets: Boolean(p['distinctTargets']),
          selected: [],
        });
        return;
      }

      case 'ATTACH_FROM_DISCARD_NOOP': {
        // BE didn't enter the selection prompt because there's nothing to do.
        // Show a toast so the player knows why their attack appeared to "miss".
        const reason = String(p['reason'] ?? '');
        const energyType = String(p['energyType'] ?? '');
        const heads = Number(p['headsCount'] ?? 0);
        const attackName = String(p['attackName'] ?? '');
        const selectionMode: AttachSelectionMode = p['selectionMode'] === 'FIXED' ? 'FIXED' : 'COIN_FLIP';
        const msg = this.attachNoopMessage(reason, energyType, heads, attackName, selectionMode);
        if (msg) this.showActionFeedback(msg);
        return;
      }

      case 'ATTACH_FROM_DISCARD_RESOLVED': {
        // Summary toast — useful so the player can confirm how many energies
        // landed and on which Pokémon, even after the modal closes.
        const attaches = (p['attaches'] as { pokemonInstanceId: string }[] | undefined) ?? [];
        if (attaches.length === 0) return;
        const playerId = p['playerId'] as number | undefined;
        if (playerId !== this.myUserId()) return;
        this.showActionFeedback(this.translate.instant(
          'GAME.BOARD.ATTACH_FROM_DISCARD_RESOLVED',
          { count: attaches.length },
        ));
        return;
      }

      case 'ENERGY_MOVE_REQUESTED': {
        const playerId = p['playerId'] as number | undefined;
        if (playerId !== this.myUserId()) return;
        const energyIndices = (p['availableEnergyIndices'] as unknown[] | undefined) ?? [];
        const targetIds = (p['availableTargetInstanceIds'] as unknown[] | undefined) ?? [];
        this.energyMovePrompt.set({
          attackName: String(p['attackName'] ?? ''),
          availableEnergyIndices: energyIndices.map(index => Number(index)),
          availableTargetInstanceIds: targetIds.map(id => String(id)),
          selectedEnergyIndex: null,
          selectedTargetInstanceId: null,
        });
        return;
      }

      case 'ENERGY_MOVED': {
        this.energyMovePrompt.set(null);
        this.playEnergyAttachSound();
        if (p['playerId'] === this.myUserId()) {
          this.showActionFeedback(this.translate.instant('GAME.BOARD.ENERGY_MOVE_RESOLVED'));
        }
        return;
      }

      case 'ENERGY_MOVE_SKIPPED': {
        this.energyMovePrompt.set(null);
        if (p['playerId'] === this.myUserId()) {
          const reason = String(p['reason'] ?? '');
          const key = reason === 'NO_ENERGY'
            ? 'GAME.BOARD.ENERGY_MOVE_NO_ENERGY'
            : 'GAME.BOARD.ENERGY_MOVE_NO_BENCH';
          this.showActionFeedback(this.translate.instant(key));
        }
        return;
      }

      case 'DECK_SEARCH_REQUESTED': {
        const playerId = p['playerId'] as number | undefined;
        if (playerId !== this.myUserId()) return;
        const rawIds = (p['eligibleCardIds'] as unknown[] | undefined) ?? [];
        const eligibleCardIds = rawIds.map(id => String(id));
        this.deckSearchPrompt.set({
          attackName: String(p['attackName'] ?? ''),
          requiredType: String(p['requiredType'] ?? ''),
          requiredSupertype: String(p['requiredSupertype'] ?? 'Pokémon'),
          eligibleCardIds,
        });
        this.openDeckSearchBrowser(eligibleCardIds);
        return;
      }

      case 'DECK_SEARCH_RESOLVED': {
        // Server confirmed the pick. Close the attacker's search browser.
        this.deckSearchPrompt.set(null);
        this.browserConfig.set(null);

        // TCG rule: "reveal it" — show the taken card to the opponent.
        const took = Boolean(p['took']);
        const chosenCardId = String(p['cardId'] ?? '');
        const resolvedAttackName = String(p['attackName'] ?? '');
        const searchPlayerId = p['playerId'] as number | undefined;
        if (took && chosenCardId && searchPlayerId !== this.myUserId()) {
          const t = (key: string, params?: Record<string, unknown>) =>
            this.translate.instant(key, params);
          this.cardService.getCardById(chosenCardId)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (card) => {
                this.browserConfig.set({
                  title: t('GAME.MODAL.DECK_SEARCH_REVEAL_TITLE', { attack: resolvedAttackName }),
                  subtitle: t('GAME.MODAL.DECK_SEARCH_REVEAL_SUBTITLE'),
                  cards: [{
                    cardId: card.id,
                    instanceKey: `${card.id}:reveal`,
                    name: card.name,
                    imageUrl: card.imageSmallUrl,
                    supertype: card.supertype,
                    subtypes: card.subtypes ?? [],
                    eligible: false,
                  }],
                  maxSelectable: 0,
                  confirmLabel: t('COMMON.CLOSE'),
                  allowSkip: false,
                });
              },
              error: () => {},
            });
        }
        return;
      }

      case 'DECK_SEARCH_NOOP': {
        // No eligible card in the deck — show a toast and the BE already
        // reshuffled/continued, so nothing to do here.
        const playerId = p['playerId'] as number | undefined;
        if (playerId === this.myUserId()) {
          this.showActionFeedback(
            this.translate.instant('GAME.BOARD.DECK_SEARCH_NO_RESULT'));
        }
        this.deckSearchPrompt.set(null);
        this.browserConfig.set(null);
        return;
      }

      case 'SWITCH_REQUESTED': {
        const playerId = p['playerId'] as number | undefined;
        if (playerId !== this.myUserId()) return;
        const rawIds = (p['availableInstanceIds'] as unknown[] | undefined) ?? [];
        this.switchSelectionPrompt.set({
          reason: String(p['reason'] ?? 'ATTACK'),
          sourceAttackName: String(p['sourceAttackName'] ?? ''),
          sourceCardId: String(p['sourceCardId'] ?? ''),
          availableInstanceIds: rawIds.map(id => String(id)),
        });
        return;
      }

      case 'POKEMON_SWITCHED': {
        // Server confirmed the swap. Clear the prompt regardless of which side
        // owned it — the next SWITCH_REQUESTED (if any) will re-open for the
        // other player. The board will repaint from STATE_SYNC.
        this.switchSelectionPrompt.set(null);
        return;
      }

      case 'COIN_FLIP':
        return this.dispatchCoinFlip(p);

      case 'MULLIGAN_REVEAL': {
        const playerId = p['playerId'] as number;
        const revealId = p['revealId'] as string;
        const deadlineEpochMs = p['deadlineEpochMs'] as number;
        const isMyReveal = playerId === this.myUserId();

        return new Promise<void>((resolve) => {
          this._mulliganRevealResolve = resolve;
          clearTimeout(this._mulliganRevealTimer);
          // Fallback: auto-resolve 500ms after the server deadline so the
          // sequencer never gets stuck if the component fires late.
          const msLeft = Math.max(0, deadlineEpochMs - Date.now());
          this._mulliganRevealTimer = setTimeout(() => {
            this.mulliganRevealData.set(null);
            this.mulliganWaitingData.set(null);
            resolve();
            this._mulliganRevealResolve = undefined;
          }, msLeft + 500);

          if (isMyReveal) {
            this.mulliganWaitingData.set({ deadlineEpochMs });
            if (this.isPveGame()) {
              clearTimeout(this._mulliganRevealTimer);
              this._mulliganRevealTimer = setTimeout(() => {
                this.mulliganWaitingData.set(null);
                resolve();
                this._mulliganRevealResolve = undefined;
              }, PVE_MULLIGAN_REVEAL_AUTO_ACK_MS);
            }
          } else {
            this.mulliganRevealData.set({
              revealId,
              handCards: (p['handCards'] as string[]) ?? [],
              mulliganCount: (p['mulliganCount'] as number) ?? 1,
              deadlineEpochMs,
            });
            this.schedulePveMulliganRevealAutoAck(revealId);
          }
        });
      }

      case 'MULLIGAN': {
        const isOwn = (p['playerId'] as number) === this.myUserId();
        // Guard so the snapshot-replay effect doesn't double-fire if the live
        // event happened to land before the first STATE_SYNC observation.
        this._mulliganReplayed = true;
        return this.mulliganCeremony.enqueueAndWait({
          side: isOwn ? 'player' : 'opponent',
          count: (p['mulliganCount'] as number) ?? 1,
          extra: (p['extraCardsDrawn'] as number) ?? 0,
        });
      }

      case 'GAME_START': {
        const firstPlayerId = p['firstPlayerId'] as number | undefined;
        const isMe = firstPlayerId != null && firstPlayerId === this.myUserId();
        this.playMulliganSound();
        return this.matchStartOverlay.showAndWait({
          firstSide: isMe ? 'me' : 'opponent',
          turnNumber: 1,
        });
      }

      case 'GAME_OVER': {
        const winnerId = p['winnerId'] as number;
        this.gameOverPayload.set({
          winnerId,
          reason: p['reason'] as string,
        });
        this.gameService.clearActiveGame();
        this.showGameOver.set(true);
        if (!this.victorySoundPlayed && winnerId === this.myUserId()) {
          this.victorySoundPlayed = true;
          this.playVictorySound();
        }
        return;
      }

      case 'MATCH_RESULT':
        this.matchResult.set(p as unknown as MatchResultPayload);
        return;

      case 'CARD_DRAWN': {
        const playerId = p['playerId'] as number | undefined;
        // During the initial deal the ceremony owns the deck pulse — its
        // per-card flights drive the animation. Skip the trigger here.
        if (this._initialDealRunning || this._awaitingInitialDeal) return;
        if (playerId != null && playerId !== this.myUserId()) {
          this.oppDrawTrigger.update(n => n + 1);
        }
        return;
      }

      // INITIAL_HAND_DEALT is emitted by the BE in SetupState.onEnter — but the
      // STOMP subscriptions on the FE aren't active yet (the FE only subscribes
      // after receiving the initial HTTP state). The events are lost on the
      // wire. The ceremony is driven from STATE_SYNC instead (see
      // syncHandFromState for the local hand and the opponent-deal effect for
      // the rival side). This case is kept as a no-op so an explicit re-emit
      // from a future code path wouldn't double-fire.
      case 'INITIAL_HAND_DEALT':
        return;
    }
    // Shuffle trigger is no longer fired from the raw MULLIGAN event;
    // MulliganCeremonyService schedules it inside the ceremony timeline so
    // it lands after the hand→deck flights, not before them.
  }

  ngOnInit(): void {
    this.gameId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.gameId) {
      this.router.navigate(['/launcher/play']);
      return;
    }

    this.loadMatchIntroInfo();

    this.authService.getMe().pipe(takeUntilDestroyed(this.destroyRef)).subscribe((user) => {
      this.myUserId.set(user.id);
      this.playerUsername.set(user.username);
      this.youLabel.set(user.username);
    });

    // Frente A — el bootstrap del state se hace dentro de wsService.connect()
    // (onConnect dispara un único getState post-suscripción). Antes había dos
    // llamadas paralelas redundantes; ahora una sola.
    this.wsService.connect(this.gameId);
  }

  ngAfterViewInit(): void {
    this.mulliganCeremony.setAnchors({
      myDeck: this.myDeckAnchor?.nativeElement ?? null,
      oppDeck: this.oppDeckAnchor?.nativeElement ?? null,
      myHand: this.myHandAnchor?.nativeElement ?? null,
      oppHand: this.oppHandAnchor?.nativeElement ?? null,
    });
    this.mulliganCeremony.setCallbacks({
      onPlayerShuffle: () => this.myShuffleTrigger.update(n => n + 1),
      onOpponentShuffle: () => this.oppShuffleTrigger.update(n => n + 1),
      onSound: () => this.playMulliganSound(),
    });
  }

  ngOnDestroy(): void {
    this.wsService.disconnect();
    // Stop and rewind ALL audio elements so navigating away (e.g. to lobby
    // after a win) doesn't leave the victory music — or any cached effect —
    // playing in the background.
    [
      this.battleMusic,
      this.victorySound,
      this.buttonClickSound,
      this.attackHitSound,
      this.energyAttachSound,
      this.prizeTakenSound,
      this.evolutionSound,
      this.mulliganSound,
      this.chargingSound,
    ].forEach((audio) => {
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.src = '';
      } catch {
        /* defensive */
      }
    });
    if (this._timerHandle !== null) clearInterval(this._timerHandle);
    if (this._combatBannerTimer !== null) {
      clearTimeout(this._combatBannerTimer);
      this._combatBannerTimer = null;
    }
    this._drawFlightHandles.forEach((handle) => clearTimeout(handle));
    this._drawFlightHandles = [];
    if (this._stadiumSweepTimer !== null) {
      clearTimeout(this._stadiumSweepTimer);
      this._stadiumSweepTimer = null;
    }
    clearTimeout(this._mulliganRevealTimer);
    this.clearMulliganRevealAutoAckTimer();
    this._lastClientReadySubPhase = null;
    this.stopAttackChargeEffect();
    this._pendingChargeAttackerId = null;
    this._pendingChargeDefenderId = null;
    this.mulliganCeremony.reset();
    this.matchStartOverlay.reset();
    this.trainerPlayOverlay.reset();
    this.coinFlipOverlay.reset();
    this.eventSequencer.reset();
    this.eventSequencer.setDispatcher(null);
  }

  private queueStadiumSweep(side: 'player' | 'opponent'): void {
    if (typeof requestAnimationFrame !== 'function') {
      this.showStadiumSweep(side);
      return;
    }
    requestAnimationFrame(() => this.showStadiumSweep(side));
  }

  private showStadiumSweep(side: 'player' | 'opponent'): void {
    const anchor = side === 'player'
      ? this.myStadiumAnchor?.nativeElement
      : this.oppStadiumAnchor?.nativeElement;
    const rect = anchor?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const y = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    const edge = Math.max(x, window.innerWidth - x) + 120;

    if (this._stadiumSweepTimer !== null) clearTimeout(this._stadiumSweepTimer);
    this.stadiumSweep.set({
      id: ++this._stadiumSweepId,
      side,
      x,
      y,
      edge,
    });
    this._stadiumSweepTimer = setTimeout(() => {
      this.stadiumSweep.set(null);
      this._stadiumSweepTimer = null;
    }, 1120);
  }

  private loadMatchIntroInfo(): void {
    const raw = sessionStorage.getItem(`codemon_game_intro_${this.gameId}`);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<MatchIntroInfo>;
      this.matchIntroInfo.set({
        matchType: parsed.matchType ?? 'PVE',
        botDifficulty: parsed.botDifficulty ?? null,
        opponentName: parsed.opponentName ?? null,
        deckName: parsed.deckName ?? ''
      });
    } catch {
      sessionStorage.removeItem(`codemon_game_intro_${this.gameId}`);
    }
  }

  private syncHandFromState(state: GameStateDTO, uid: number): void {
    // The INITIAL_HAND_DEALT dispatcher owns the hand during the deal ceremony.
    // Suppressing STATE_SYNC here prevents the backlog from re-filling the hand
    // before (`_awaitingInitialDeal`) or during (`_initialDealRunning`) the
    // per-card flights. The dispatcher updates myHand itself as each card
    // arrives, and clears both flags when done. The fallback timer also clears
    // them on reconnection.
    if (this._initialDealRunning || this._awaitingInitialDeal) return;

    const board = state.player1.userId === uid ? state.player1 : state.player2;
    const cardIds = board.hand ?? [];
    const handKey = `${uid}:${cardIds.join('|')}`;
    if (handKey === this._lastHandSyncKey) {
      if (this.sameCardSequence(this.myHand().map(card => card.id), cardIds)) return;
      untracked(() => this.refreshHand(state));
      return;
    }

    const isFirstHandSync = this._lastHandSyncKey === '';
    const previousIds = this._lastHandIds;
    const addedCardIds = this.getAddedCardIds(previousIds, cardIds);
    // Initial setup hand: the INITIAL_HAND_DEALT event dispatcher will run the
    // per-card flights. Here we just clear the hand so the dispatcher starts
    // from an empty state — even on a fresh first sync where the event hasn't
    // been drained yet (it's queued behind the intro screen via waitForMatchStart).
    const isInitialSetupHand =
      !this._initialHandAnimationDone &&
      state.currentStateName === 'SETUP' &&
      previousIds.length === 0 &&
      cardIds.length > 0;

    this._lastHandSyncKey = handKey;
    this._lastHandIds = [...cardIds];

    // Reconexión o primer sync sin repartida inicial: mostrar todo de golpe sin animación.
    if (isFirstHandSync && !isInitialSetupHand) {
      untracked(() => this.refreshHand(state));
      return;
    }

    if (isInitialSetupHand) {
      // Snapshot the cards we expect to deal, vacíate the hand, and launch the
      // ceremony asynchronously (it awaits the "Start match" click first).
      // We can't rely on the BE INITIAL_HAND_DEALT event because it's emitted
      // during game creation, before the FE has subscribed to STOMP.
      this._awaitingInitialDeal = true;
      const cardIdsForCeremony = cardIds.slice(0, 7);
      untracked(() => this.myHand.set([]));
      void this.runInitialDealForPlayer(cardIdsForCeremony);
      return;
    }

    // Cartas nuevas durante la partida (robo de turno, prize, etc.): animación carta por carta.
    if (addedCardIds.length > 0) {
      const fromPrize = this._nextAddFromPrize;
      this._nextAddFromPrize = false;
      let baseHandCount = 0;
      untracked(() => {
        const cardIdsSet = new Set(cardIds);
        this.myHand.update(hand => hand.filter(c => cardIdsSet.has(c.id)));
        baseHandCount = this.myHand().length;
        this.animateCardsIntoHand(addedCardIds, 180, fromPrize, baseHandCount);
      });
      return;
    }

    // Sin cartas nuevas (se jugó una carta, se adjuntó energía, etc.): refresh inmediato.
    this._nextAddFromPrize = false;
    untracked(() => this.refreshHand(state));
  }

  /**
   * Initial-deal ceremonies for player and opponent. Triggered from STATE_SYNC
   * effects (the BE event INITIAL_HAND_DEALT is emitted before the FE has
   * subscribed to STOMP, so it never reaches the dispatcher).
   *
   * Both wait for the user to click "Start match" before animating — otherwise
   * the flights would play behind the intro overlay. When both ceremonies have
   * finished, `_setupCeremonyActive` drops so any pending mulligan banner /
   * reveal modal can finally mount.
   */
  private async runInitialDealForPlayer(cardIds: string[]): Promise<void> {
    await this.waitForMatchStart();
    if (cardIds.length > 0) {
      await this.animateInitialDealForPlayer(cardIds);
    }
    this.onInitialDealFinished();
  }

  private async runInitialDealForOpponent(count: number): Promise<void> {
    await this.waitForMatchStart();
    if (count > 0) {
      await this.animateInitialDealForOpponent(count);
    }
    this.onInitialDealFinished();
  }

  private onInitialDealFinished(): void {
    // Drop the gate after both deals — any queued mulligan banner / reveal
    // modal can now mount on top of cards that have actually landed.
    this._initialDealsSeen++;
    if (this._initialDealsSeen >= 2) {
      this._setupCeremonyActive.set(false);
    }
  }

  private animateInitialDealForPlayer(cardIds: string[]): Promise<void> {
    const stepMs = 220;
    return new Promise<void>(resolve => {
      this._initialHandAnimationDone = true;
      this._initialDealRunning = true;
      this._awaitingInitialDeal = false;
      untracked(() => {
        this.myHand.set([]);
        this.animateCardsIntoHand(cardIds, stepMs, false, 0);
      });
      // The last card lands at (n-1)*step + CARD_FLIGHT_LAND_MS; add a small
      // tail so the cards finish settling before the next event runs.
      const totalMs = (cardIds.length - 1) * stepMs + CARD_FLIGHT_LAND_MS + 220;
      setTimeout(() => {
        this._initialDealRunning = false;
        resolve();
      }, totalMs);
    });
  }

  private animateInitialDealForOpponent(count: number): Promise<void> {
    const stepMs = 220;
    return new Promise<void>(resolve => {
      for (let i = 0; i < count; i++) {
        const handle = setTimeout(() => {
          this.triggerOpponentDrawFlight();
          this._drawFlightHandles = this._drawFlightHandles.filter(h => h !== handle);
        }, i * stepMs);
        this._drawFlightHandles.push(handle);
      }
      // 7th flight starts at 6*step; its arc duration is ~550ms (see triggerOpponentDrawFlight).
      const totalMs = (count - 1) * stepMs + 600;
      setTimeout(resolve, totalMs);
    });
  }

  /** Devuelve los IDs de las cartas que se agregaron (están en nextIds pero no en previousIds). */
  private getAddedCardIds(previousIds: string[], nextIds: string[]): string[] {
    const remaining = new Map<string, number>();
    previousIds.forEach(id => remaining.set(id, (remaining.get(id) ?? 0) + 1));

    const added: string[] = [];
    nextIds.forEach(id => {
      const count = remaining.get(id) ?? 0;
      if (count > 0) {
        remaining.set(id, count - 1);
      } else {
        added.push(id);
      }
    });
    return added;
  }

  /**
   * Agrega las cartas de `newCardIds` a `myHand` una por vez, sincronizadas con el
   * vuelo de robo: cada carta aparece cuando el giro termina sobre su posición final.
   * `fromPrize = true` inserta al inicio del array y marca la carta para animación izquierda.
   */
  private animateCardsIntoHand(
    newCardIds: string[],
    stepMs: number,
    fromPrize = false,
    baseHandCount = this.myHand().length
  ): void {
    const existingMap = new Map(this.myHand().map(c => [c.id, c]));
    const toFetch = newCardIds.filter(id => !existingMap.has(id));

    const schedule = (cardMap: Map<string, Card>): void => {
      newCardIds.forEach((id, i) => {
        const card = cardMap.get(id);
        if (!card) return;
        const flightDelay = i * stepMs;
        const imageUrl = card.imageSmallUrl || `/api/cards/${id}/image/small`;
        if (fromPrize) {
          this.triggerMyPrizeFlight(flightDelay, baseHandCount, i, imageUrl);
        } else {
          this.triggerMyDrawFlight(flightDelay, baseHandCount, i, imageUrl);
        }
        const delay = i * stepMs + CARD_FLIGHT_LAND_MS;
        const handle = setTimeout(() => {
          this.flightLandedCardIds.update(ids => new Set([...ids, id]));
          if (fromPrize) {
            this.myHand.update(hand => [card, ...hand]);
            this.prizeCardIds.update(ids => new Set([...ids, id]));
            setTimeout(() => {
              this.prizeCardIds.update(ids => {
                const next = new Set(ids);
                next.delete(id);
                return next;
              });
            }, 500);
          } else {
            this.myHand.update(hand => [...hand, card]);
          }
          setTimeout(() => {
            this.flightLandedCardIds.update(ids => {
              const next = new Set(ids);
              next.delete(id);
              return next;
            });
          }, 180);
          this._drawFlightHandles = this._drawFlightHandles.filter(h => h !== handle);
        }, delay);
        this._drawFlightHandles.push(handle);
      });
    };

    if (toFetch.length === 0) {
      schedule(existingMap);
      return;
    }

    const fetched = new Map(existingMap);
    let pending = toFetch.length;
    toFetch.forEach(id => {
      this.cardService.getCardById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: card => { fetched.set(id, card); if (--pending === 0) schedule(fetched); },
        error: ()   => {                         if (--pending === 0) schedule(fetched); },
      });
    });
  }

  private triggerMyDrawFlight(
    delayMs = 0,
    baseHandCount = this.myHand().length,
    sequenceIndex = 0,
    cardImageUrl = ''
  ): void {
    if (delayMs > 0) {
      const handle = setTimeout(() => {
        this._drawFlightHandles = this._drawFlightHandles.filter((h) => h !== handle);
        this.triggerMyDrawFlight(0, baseHandCount, sequenceIndex, cardImageUrl);
      }, delayMs);
      this._drawFlightHandles.push(handle);
      return;
    }

    const deckEl = this.myDeckAnchor?.nativeElement;
    const handEl = this.myHandAnchor?.nativeElement;
    if (!deckEl || !handEl) return;

    const deckCardEl = deckEl.querySelector('.pile--deck .card-slot') as HTMLElement | null;
    const deckRect = (deckCardEl ?? deckEl).getBoundingClientRect();
    const handRect = handEl.getBoundingClientRect();

    const startX = deckRect.left + deckRect.width * 0.5;
    const startY = deckRect.top + deckRect.height * 0.45;
    const endX = this.handInsertionX(handRect, baseHandCount, sequenceIndex, 'right');
    const endY = this.handLandingCenterY(handRect, deckRect.height);
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const id = ++this._drawFlightId;

    this.myDrawFlights.update((flights) => [
      ...flights,
      {
        id,
        cardImageUrl,
        width: deckRect.width,
        height: deckRect.height,
        startX,
        startY,
        deltaX,
        deltaY,
        midX: deltaX * 0.48,
        midY: deltaY * 0.44 - 90,
      },
    ]);

    const handle = setTimeout(() => {
      this.myDrawFlights.update((flights) => flights.filter((flight) => flight.id !== id));
      this._drawFlightHandles = this._drawFlightHandles.filter((h) => h !== handle);
    }, CARD_FLIGHT_TOTAL_MS);
    this._drawFlightHandles.push(handle);
  }

  private triggerMyPrizeFlight(
    delayMs = 0,
    baseHandCount = this.myHand().length,
    sequenceIndex = 0,
    cardImageUrl = ''
  ): void {
    if (delayMs > 0) {
      const handle = setTimeout(() => {
        this._drawFlightHandles = this._drawFlightHandles.filter(h => h !== handle);
        this.triggerMyPrizeFlight(0, baseHandCount, sequenceIndex, cardImageUrl);
      }, delayMs);
      this._drawFlightHandles.push(handle);
      return;
    }

    const prizeEl = this.myPrizesAnchor?.nativeElement;
    const handEl = this.myHandAnchor?.nativeElement;
    if (!prizeEl || !handEl) return;

    const prizeCards = prizeEl.querySelectorAll<HTMLElement>('.card-back');
    const prizeCardEl = prizeCards.item(prizeCards.length - 1);
    const prizeRect = (prizeCardEl ?? prizeEl).getBoundingClientRect();
    const handRect = handEl.getBoundingClientRect();

    const startX = prizeRect.left + prizeRect.width * 0.5;
    const startY = prizeRect.top + prizeRect.height * 0.45;
    const endX = this.handInsertionX(handRect, baseHandCount, sequenceIndex, 'left');
    const endY = this.handLandingCenterY(handRect, prizeRect.height);
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const id = ++this._drawFlightId;

    this.myPrizeFlights.update(flights => [
      ...flights,
      {
        id,
        cardImageUrl,
        width: prizeRect.width,
        height: prizeRect.height,
        startX,
        startY,
        deltaX,
        deltaY,
        midX: deltaX * 0.48,
        midY: deltaY * 0.44 - 90,
      },
    ]);

    const handle = setTimeout(() => {
      this.myPrizeFlights.update(flights => flights.filter(f => f.id !== id));
      this._drawFlightHandles = this._drawFlightHandles.filter(h => h !== handle);
    }, CARD_FLIGHT_TOTAL_MS);
    this._drawFlightHandles.push(handle);
  }

  private handInsertionX(
    handRect: DOMRect,
    baseHandCount: number,
    sequenceIndex: number,
    side: 'left' | 'right'
  ): number {
    const countAfterInsert = Math.max(1, baseHandCount + sequenceIndex + 1);
    const index = side === 'right' ? countAfterInsert - 1 : 0;
    const step = this.handCardStepPx();
    return handRect.left + handRect.width * 0.5 + (index - (countAfterInsert - 1) / 2) * step;
  }

  private handCardStepPx(): number {
    const handEl = this.myHandAnchor?.nativeElement;
    const cardImg = handEl?.querySelector('.hand-card .card-img') as HTMLElement | null;
    const measuredWidth = cardImg?.getBoundingClientRect().width ?? 0;
    const width = measuredWidth > 0
      ? measuredWidth
      : Math.max(110, Math.min(window.innerWidth * 0.0713, 140)) || HAND_CARD_FALLBACK_WIDTH;
    return Math.max(1, width - HAND_CARD_OVERLAP_PX);
  }

  private handLandingCenterY(handRect: DOMRect, flightHeight: number): number {
    const handWidth = this.handCardWidthPx();
    const handHeight = handWidth * 1.4;
    const handRestY = handWidth * 0.81;
    const restingTop = handRect.bottom - handHeight + handRestY;
    return restingTop + flightHeight / 2;
  }

  private handCardWidthPx(): number {
    const handEl = this.myHandAnchor?.nativeElement;
    const cardImg = handEl?.querySelector('.hand-card .card-img') as HTMLElement | null;
    const measuredWidth = cardImg?.getBoundingClientRect().width ?? 0;
    return measuredWidth > 0
      ? measuredWidth
      : Math.max(110, Math.min(window.innerWidth * 0.0713, 140)) || HAND_CARD_FALLBACK_WIDTH;
  }

  private _resetTimer(
    turnKey: string | null,
    turnTimeoutAt: string | null,
    _turnStartedAt: string | null,
    turnLimitSeconds: number,
  ): void {
    const fallbackLimit = Number.isFinite(turnLimitSeconds) && turnLimitSeconds > 0
      ? turnLimitSeconds
      : GameBoardComponent.TURN_ACTION_LIMIT_SECONDS;

    if (turnKey === null) {
      this.clearTurnTimer();
      this._turnTimerKey = null;
      this.turnSecondsLeft.set(fallbackLimit);
      return;
    }

    if (turnKey === this._turnTimerKey) {
      return;
    }

    const previousTurnKey = this._turnTimerKey;
    this._turnTimerKey = turnKey;
    this.clearTurnTimer();

    const serverDeadlineMs = turnTimeoutAt ? new Date(turnTimeoutAt).getTime() : Number.NaN;
    const useServerDeadline = previousTurnKey === null && Number.isFinite(serverDeadlineMs);
    const deadlineMs = useServerDeadline
      ? serverDeadlineMs
      : Date.now() + fallbackLimit * 1000;

    if (!Number.isFinite(deadlineMs)) {
      this.turnSecondsLeft.set(fallbackLimit);
      return;
    }
    const tick = (): void => {
      const left = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      this.turnSecondsLeft.set(left);
    };
    tick();
    this._timerHandle = setInterval(tick, 1000);
  }

  private clearTurnTimer(): void {
    if (this._timerHandle !== null) {
      clearInterval(this._timerHandle);
      this._timerHandle = null;
    }
  }

  private autoConfirmDrawIfNeeded(state: GameStateDTO): void {
    const uid = this.myUserId();
    if (uid === null || state.currentStateName !== 'DRAW_PHASE' || state.currentTurnPlayerId !== uid) return;

    const key = `${state.turnNumber}:${uid}`;
    if (this._lastAutoConfirmedDrawKey === key) return;

    this._lastAutoConfirmedDrawKey = key;
    this.onAction({ type: ActionType.CONFIRM_DRAW });
  }

  /** Toggle a bench Pokémon in the in-progress selection. Caps at `count`. */
  toggleBenchSelection(instanceId: string): void {
    const current = this.benchSelectionPrompt();
    if (!current) return;
    const selected = [...current.selected];
    const idx = selected.indexOf(instanceId);
    if (idx >= 0) {
      selected.splice(idx, 1);
    } else if (selected.length < current.count) {
      selected.push(instanceId);
    }
    this.benchSelectionPrompt.set({ ...current, selected });
  }

  isBenchSelected(instanceId: string): boolean {
    return this.benchSelectionPrompt()?.selected.includes(instanceId) ?? false;
  }

  /** Returns 1-based pick order for the badge, or 0 if not selected. */
  benchSelectionOrder(instanceId: string): number {
    const sel = this.benchSelectionPrompt()?.selected ?? [];
    return sel.indexOf(instanceId) + 1;
  }

  confirmBenchSelection(): void {
    const prompt = this.benchSelectionPrompt();
    if (!prompt) return;
    if (prompt.selected.length !== prompt.count) return;
    this.benchSelectionPrompt.set(null);
    this.onAction({
      type: ActionType.SELECT_BENCH_TARGETS,
      extra: { selectedInstanceIds: prompt.selected },
    });
  }

  /** Cycle a bench target into the next available attach slot. Each click
   *  appends one pick; repetitions are allowed because Seafaring's text says
   *  "in any way you like" (the same Pokémon can receive multiple energies). */
  pickAttachTarget(instanceId: string): void {
    const current = this.attachSelectionPrompt();
    if (!current) return;
    if (!current.availableInstanceIds.includes(instanceId)) return;
    if (current.distinctTargets && current.selected.includes(instanceId)) {
      this.attachSelectionPrompt.set({
        ...current,
        selected: current.selected.filter(id => id !== instanceId),
      });
      return;
    }
    if (current.selected.length >= current.count) return;
    this.attachSelectionPrompt.set({
      ...current,
      selected: [...current.selected, instanceId],
    });
  }

  /** Returns how many of this pokemon's instanceId are currently selected. */
  attachSelectionCountFor(instanceId: string): number {
    const sel = this.attachSelectionPrompt()?.selected ?? [];
    let n = 0;
    for (const s of sel) if (s === instanceId) n++;
    return n;
  }

  /** Removes the LAST attach for that bench instance — used by the
   *  per-card "remove one" button so the player can correct mistakes. */
  removeOneAttachFor(instanceId: string): void {
    const current = this.attachSelectionPrompt();
    if (!current) return;
    const idx = current.selected.lastIndexOf(instanceId);
    if (idx < 0) return;
    const selected = [...current.selected];
    selected.splice(idx, 1);
    this.attachSelectionPrompt.set({ ...current, selected });
  }

  resetAttachSelection(): void {
    const current = this.attachSelectionPrompt();
    if (!current) return;
    this.attachSelectionPrompt.set({ ...current, selected: [] });
  }

  confirmAttachSelection(): void {
    const prompt = this.attachSelectionPrompt();
    if (!prompt) return;
    const action = buildAttachTargetsAction(prompt.selected, prompt.count);
    if (!action) return;
    this.attachSelectionPrompt.set(null);
    this.onAction(action);
  }

  attachPromptDescriptionKey(distinctTargets: boolean, selectionMode: AttachSelectionMode): string {
    return attachSelectionDescriptionKey(distinctTargets, selectionMode);
  }

  selectEnergyToMove(index: number): void {
    const prompt = this.energyMovePrompt();
    if (!prompt || !prompt.availableEnergyIndices.includes(index)) return;
    this.energyMovePrompt.set({ ...prompt, selectedEnergyIndex: index });
  }

  selectEnergyMoveTarget(instanceId: string): void {
    const prompt = this.energyMovePrompt();
    if (!prompt || !prompt.availableTargetInstanceIds.includes(instanceId)) return;
    this.energyMovePrompt.set({ ...prompt, selectedTargetInstanceId: instanceId });
  }

  confirmEnergyMove(): void {
    const prompt = this.energyMovePrompt();
    const active = this.myBoard()?.active;
    if (!prompt || !active) return;
    const action = buildEnergyMoveAction(prompt, active.attachedEnergies);
    if (action) this.onAction(action);
  }

  private attachNoopMessage(reason: string, energyType: string, heads: number, attackName: string,
                            selectionMode: AttachSelectionMode): string {
    const type = energyType && energyType !== 'ANY' ? energyType : '';
    if (reason === 'NO_HEADS') {
      return this.translate.instant('GAME.BOARD.ATTACH_FROM_DISCARD_NO_HEADS', { attack: attackName });
    }
    if (reason === 'NO_ENERGY') {
      if (selectionMode === 'FIXED') {
        return this.translate.instant('GAME.BOARD.ATTACH_FROM_DISCARD_FIXED_NO_ENERGY', { type });
      }
      return this.translate.instant('GAME.BOARD.ATTACH_FROM_DISCARD_NO_ENERGY', { type, heads });
    }
    if (reason === 'NO_BENCH') {
      if (selectionMode === 'FIXED') {
        return this.translate.instant('GAME.BOARD.ATTACH_FROM_DISCARD_FIXED_NO_BENCH');
      }
      return this.translate.instant('GAME.BOARD.ATTACH_FROM_DISCARD_NO_BENCH', { heads });
    }
    return '';
  }

  /** Single-select pick for the Rapid-Spin-style switch prompt. */
  selectSwitchTarget(instanceId: string): void {
    const prompt = this.switchSelectionPrompt();
    if (!prompt) return;
    if (!prompt.availableInstanceIds.includes(instanceId)) return;
    this.switchSelectionPrompt.set(null);
    this.onAction({
      type: ActionType.SELECT_SWITCH_TARGET,
      targetPokemonId: instanceId,
      extra: { targetInstanceId: instanceId },
    });
  }

  onAction(action: GameAction): void {
    // Frente C — gate this action behind a pending lock so the UI can block
    // double-submits and show "waiting" feedback. The txId travels in `extra`
    // and is echoed back by the BE in the STATE_SYNC payload.
    if (this.pendingAction.isLocked()) {
      return;
    }
    const scope = this.scopeForAction(action.type);
    const txId = this.pendingAction.begin(action.type, scope);
    const wired: GameAction = {
      ...action,
      extra: { ...(action.extra ?? {}), txId },
    };

    // Bench→active flight must be triggered BEFORE the optimistic predictor
    // runs — otherwise the bench DOM node for the target instance is gone and
    // the ACTIVE_REPLACED event handler has no source rect to fly from.
    this.maybeStartBenchToActiveFlight(action);

    // Frente B — if a predictor exists for this action type, apply it now so the
    // UI updates instantly. The STATE_SYNC (or ACTION_REJECTED) will commit/rollback
    // the overlay when the BE confirms.
    const uid = this.myUserId();
    if (uid !== null) {
      const predictor = predictorFor(uid, wired);
      if (predictor) {
        this.optimisticStore.applyOptimistic(txId, predictor);
      }
    }

    // Frente B+GSAP — for EVOLVE_POKEMON, run a glow overlay on the target slot
    // while the BE validates. The animation either reveals the new sprite
    // (commit) or shakes + flies the card back to the hand (reject).
    if (action.type === ActionType.EVOLVE_POKEMON && action.targetPokemonId) {
      void this.runEvolutionOverlay(action.targetPokemonId, action.cardId, txId);
    }

    // Frente A — el state se actualiza vía STATE_SYNC por WebSocket después de cada
    // acción procesada por el BE. Ya no hace falta refrescar con HTTP getState.
    this.gameService.processAction(this.gameId, wired).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result: GameActionResult) => {
        // BE returns HTTP 200 even on domain failures (insufficient energy, asleep,
        // wrong phase, etc). Surface those as a toast so the user gets feedback.
        if (result && result.success === false) {
          this.megaEvolutionEndedTurn.set(false);
          if (action.type === ActionType.TAKE_PRIZE) this._nextAddFromPrize = false;
          this.actionError.set(result.error ?? this.translate.instant('GAME.BOARD.ACTION_ERROR'));
          setTimeout(() => this.actionError.set(null), 4000);
          // Action rejected → roll back any optimistic overlay + release lock.
          this.optimisticStore.rollback(txId);
          this.pendingAction.reject(txId);
        } else if (action.type === ActionType.CONCEDE) {
          this.gameService.clearActiveGame();
        }
        // success === true: the matching STATE_SYNC will commit + resolve the pending.
      },
      error: (err) => {
        this.megaEvolutionEndedTurn.set(false);
        if (action.type === ActionType.TAKE_PRIZE) this._nextAddFromPrize = false;
        this.showActionError(err);
        // HTTP failure → roll back optimism and release the lock; the action
        // never reached the engine in a useful way.
        this.optimisticStore.rollback(txId);
        this.pendingAction.resolve(txId);
      },
    });
  }

  /**
   * Frente C — classifies which controls a given action's pending lock should affect.
   * 'global' blocks every control; 'action' blocks only action-emitters; 'target-specific'
   * blocks just the originating Pokémon's controls. Conservative default: 'action'.
   */
  private scopeForAction(type: ActionType): PendingScope {
    switch (type) {
      case ActionType.END_TURN:
      case ActionType.CONCEDE:
      case ActionType.REPLACE_ACTIVE_AFTER_KO:
      case ActionType.SELECT_SWITCH_TARGET:
      case ActionType.SELECT_ENERGY_MOVE:
      case ActionType.CONFIRM_SETUP:
      case ActionType.CHOOSE_FIRST_PLAYER:
      case ActionType.TAKE_PRIZE:
        return 'global';
      case ActionType.DECLARE_ATTACK:
      case ActionType.USE_ABILITY:
      case ActionType.RETREAT:
        return 'target-specific';
      default:
        return 'action';
    }
  }

  private showActionError(err: unknown): void {
    const body = (err as { error?: { message?: string; error?: string } } | null)?.error;
    const message = body?.message ?? body?.error ?? this.translate.instant('GAME.BOARD.ACTION_ERROR');
    this.actionError.set(message);
    setTimeout(() => this.actionError.set(null), 4000);
  }

  private _combatBannerTimer: ReturnType<typeof setTimeout> | null = null;
  private combatOutcomeParts: string[] = [];
  /** Single writer for `combatBanner` — clears any pending fade so a newer
   *  message can't be wiped by a stale setTimeout from the previous one. */
  private selfDamageCauseLabelKey(cause: string): string {
    switch (cause) {
      case 'CONFUSION': return 'GAME.BOARD.SELF_DAMAGE_CONFUSION';
      case 'RECOIL': return 'GAME.BOARD.SELF_DAMAGE_RECOIL';
      case 'FLIP_TAILS_SELF_DAMAGE': return 'GAME.BOARD.SELF_DAMAGE_RECOIL';
      default: return 'GAME.BOARD.SELF_DAMAGE';
    }
  }

  private showCombatBanner(msg: string): void {
    if (this._combatBannerTimer) clearTimeout(this._combatBannerTimer);
    this.combatBanner.set(msg);
    this._combatBannerTimer = setTimeout(() => {
      this._combatBannerTimer = null;
      this.combatBanner.set(null);
    }, GameBoardComponent.COMBAT_BANNER_MS);
  }

  private showCombatOutcome(message: string): void {
    if (!message || this.combatOutcomeParts.includes(message)) return;
    this.combatOutcomeParts.push(message);
    this.showCombatBanner(this.combatOutcomeParts.join(' · '));
  }

  private async playAttackSequence(
    event: GameEvent,
    attackerId: string,
    defenderId: string,
    attackName: string,
    selfTargeted: boolean,
  ): Promise<void> {
    this.combatOutcomeParts = [];
    this.lastAnnouncedAttackName = attackName;
    this.lastAnnouncedAttackerName = this.inPlayPokemonName(attackerId);
    if (attackName) {
      if (this.damageBreakdownEnabled() && !selfTargeted) {
        this.damageBreakdown.set({
          tick: ++this.damageBreakdownTick,
          phase: 'announcement',
          attackerName: this.lastAnnouncedAttackerName,
          defenderName: this.inPlayPokemonName(defenderId),
          attackName,
          baseDamage: 0,
          damageSteps: [],
          preResistanceDamage: 0,
          flatModifier: 0,
          modifierSourceCardId: '',
          weaknessAdded: 0,
          resistanceReduced: 0,
          finalDamage: 0,
        });
      }
      const announcementKey = selfTargeted
        ? 'GAME.BOARD.COMBAT_ACTION_ANNOUNCEMENT'
        : 'GAME.BOARD.COMBAT_ATTACK_ANNOUNCEMENT';
      this.showCombatBanner(this.translate.instant(announcementKey, {
        pokemon: this.lastAnnouncedAttackerName,
        action: attackName,
      }));
      await this.delay(GameBoardComponent.ATTACK_ANNOUNCEMENT_MS);
    }
    this.wsService.applyAttackDeclared(event);
    const deferProjectile = this.damageBreakdownEnabled()
      && !selfTargeted
      && this.attackExpectsDamage(attackerId, attackName);
    if (attackerId && defenderId && !selfTargeted) {
      if (deferProjectile) {
        this._pendingChargeAttackerId = attackerId;
        this._pendingChargeDefenderId = defenderId;
        this.startAttackChargeEffect(attackerId);
      } else {
        this.playAttackProjectile(attackerId, defenderId);
        await this.delay(GameBoardComponent.ATTACK_ANIM_MS);
      }
    }
  }

  private async playDamageSequence(
    event: GameEvent,
    finalDamage: number,
    tags: string[],
    pairedKO: GameEvent | null,
    applyDamageEvent = true,
  ): Promise<void> {
    const payload = event.payload ?? {};
    if (this.damageBreakdownEnabled()) {
      const source = String(payload['selfDamageCause'] ?? payload['source'] ?? '');
      this.damageBreakdown.set({
        tick: ++this.damageBreakdownTick,
        phase: 'calculation',
        attackerName: String(payload['pokemonName'] ?? '') || this.inPlayPokemonName(String(payload['attackerId'] ?? '')),
        defenderName: String(payload['pokemonName'] ?? '') || this.inPlayPokemonName(String(payload['defenderId'] ?? '')),
        attackName: source
          ? this.translate.instant(`GAME.DAMAGE_CALC.CAUSE.${source}`)
          : this.lastAnnouncedAttackName || this.translate.instant('GAME.DAMAGE_CALC.ATTACK_FALLBACK'),
        baseDamage: Number(payload['baseDamage'] ?? 0),
        damageSteps: Array.isArray(payload['damageSteps']) ? payload['damageSteps'] as DamageStep[] : [],
        preResistanceDamage: Number(payload['damageBeforeWeaknessResistance'] ?? finalDamage),
        flatModifier: Number(payload['flatDamageModifier'] ?? 0),
        modifierSourceCardId: String(payload['modifierSourceCardId'] ?? ''),
        weaknessAdded: Number(payload['weaknessDamageAdded'] ?? 0),
        resistanceReduced: Number(payload['resistanceDamageReduced'] ?? 0),
        finalDamage,
      });
      await this.delay(4200);
      // Stop Three.js fire + vibration; audio keeps playing through the projectile
      if (this._chargeCleanup) {
        this._chargeCleanup();
        this._chargeCleanup = null;
      }
      const pendingAttId = this._pendingChargeAttackerId;
      const pendingDefId = this._pendingChargeDefenderId;
      this._pendingChargeAttackerId = null;
      this._pendingChargeDefenderId = null;
      if (pendingAttId && pendingDefId) {
        this.playAttackProjectile(pendingAttId, pendingDefId);
        await this.delay(GameBoardComponent.ATTACK_ANIM_MS);
      }
      // Fade audio out after the projectile lands
      this.fadeOutChargingSound();
    }
    if (applyDamageEvent) this.wsService.applyDamage(event);
    if (finalDamage > 0) this.playAttackHitSound();
    if (pairedKO) this.wsService.applyKO(pairedKO);

    await this.delay(pairedKO
      ? Math.max(GameBoardComponent.DAMAGE_ANIM_MS, GameBoardComponent.KO_ANIM_MS)
      : GameBoardComponent.DAMAGE_ANIM_MS);

    const result = finalDamage > 0
      ? this.translate.instant('GAME.BOARD.COMBAT_DAMAGE_ACTION', {
          pokemon: this.lastAnnouncedAttackerName,
          attack: this.lastAnnouncedAttackName,
          damage: finalDamage,
        })
      : this.translate.instant('GAME.BOARD.COMBAT_NO_DAMAGE_ACTION', {
          pokemon: this.lastAnnouncedAttackerName,
          action: this.lastAnnouncedAttackName,
        });
    this.showCombatOutcome(tags.length > 0 ? `${result} · ${tags.join(' · ')}` : result);
    this.damageBreakdown.set(null);
  }

  private delay(ms: number): Promise<void> {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  private inPlayPokemonName(instanceId: string): string {
    const boards = [this.myBoard(), this.opponentBoard()];
    for (const board of boards) {
      if (board?.active?.instanceId === instanceId) return board.active.name;
      const bench = board?.bench.find(pokemon => pokemon.instanceId === instanceId);
      if (bench) return bench.name;
    }
    return this.translate.instant('GAME.DAMAGE_CALC.POKEMON_FALLBACK');
  }

  private consumeFollowingKO(
    event: GameEvent,
    context: EventDispatchContext,
    targetInstanceId: string,
  ): GameEvent | null {
    if (!targetInstanceId) return null;
    const next = context.peekNext();
    if (!next || next.eventType !== 'POKEMON_KO' || next.gameId !== event.gameId) {
      return null;
    }
    const koTarget = String(next.payload?.['targetInstanceId'] ?? '');
    if (koTarget !== targetInstanceId) {
      return null;
    }
    return context.consumeNext();
  }

  private notifyMegaEvolutionTurnEnd(): void {
    this.megaEvolutionEndedTurn.set(true);
    this.combatBanner.set(this.translate.instant('GAME.NOTIFICATION.MEGA_EVOLUTION'));
    setTimeout(() => this.combatBanner.set(null), 3000);
  }

  onCoinFlipDismissed(): void {
    this.coinFlipOverlay.dismiss();
  }

  /**
   * Maps a backend COIN_FLIP event into the overlay state. Branches on
   * `context` (FIRST_TURN / CONFUSION_CHECK / BURNED / ASLEEP / ATTACK_EFFECT)
   * and on `reason` for attack-effect flips, so the player sees what the flip
   * is *for* (header) and what happened (subtitle), not just HEADS/TAILS.
   *
   * Returns the promise the EventSequencer awaits so multi-flip animations
   * stay in lockstep with the surrounding events.
   */
  private dispatchCoinFlip(p: Record<string, unknown>): Promise<void> | void {
    const ctx = String(p['context'] ?? '');
    const reason = String(p['reason'] ?? ctx ?? '');
    const result = (p['result'] as 'HEADS' | 'TAILS' | undefined) ?? undefined;
    const rawResults = p['results'] as unknown;
    const results: ('HEADS' | 'TAILS')[] | undefined = Array.isArray(rawResults)
      ? (rawResults as unknown[]).map((r) => String(r) as 'HEADS' | 'TAILS')
      : undefined;
    const attackName = (p['attackName'] as string | undefined) ?? '';
    const actorPlayerId = (p['actorPlayerId'] as number | undefined) ?? null;
    const isMine = actorPlayerId != null && actorPlayerId === this.myUserId();
    const ownerKey = isMine ? 'GAME.COIN_FLIP.OWNER.YOU' : 'GAME.COIN_FLIP.OWNER.OPPONENT';

    // 1) FIRST_TURN — keep the original cinematic large overlay intact.
    if (ctx === 'FIRST_TURN') {
      const state = this.gameState();
      const isPlayer1 = state != null && state.player1.userId === this.myUserId();
      const myFace: 'HEADS' | 'TAILS' = isPlayer1 ? 'HEADS' : 'TAILS';
      const opponentFace: 'HEADS' | 'TAILS' = isPlayer1 ? 'TAILS' : 'HEADS';
      return this.coinFlipOverlay.showAndWait({
        variant: 'large',
        result: result ?? 'HEADS',
        winnerPlayerId: (p['winnerPlayerId'] as number | undefined) ?? null,
        myFace,
        opponentFace,
      });
    }

    // 2) Confusion check (the attacker flips to see if confused attack fails).
    if (ctx === 'CONFUSION_CHECK') {
      return this.coinFlipOverlay.showAndWait({
        variant: 'small',
        result: result ?? 'HEADS',
        headerKey: 'GAME.COIN_FLIP.HEADER.CONFUSION',
        subtitleKey: result === 'HEADS'
          ? 'GAME.COIN_FLIP.SUB.CONFUSION_OK'
          : 'GAME.COIN_FLIP.SUB.CONFUSION_HURT',
      });
    }

    // 3) Status ticks (BURNED, ASLEEP) — between-turns processing already logs
    //    these, but per the design we also show a small overlay for consistency.
    if (ctx === 'BURNED' || ctx === 'ASLEEP') {
      return this.coinFlipOverlay.showAndWait({
        variant: 'small',
        result: result ?? 'HEADS',
        headerKey: ctx === 'BURNED'
          ? 'GAME.COIN_FLIP.HEADER.BURNED'
          : 'GAME.COIN_FLIP.HEADER.ASLEEP',
        subtitleKey: this.statusFlipSubtitleKey(ctx, result),
      });
    }

    // 4) Attack effect / XY1 handlers — copy depends on `reason`.
    if (ctx === 'ATTACK_EFFECT' || ctx === '') {
      return this.coinFlipOverlay.showAndWait({
        variant: 'small',
        result,
        results,
        headerKey: this.attackFlipHeaderKey(reason),
        headerParams: this.attackFlipHeaderParams(reason, attackName, this.translate.instant(ownerKey), p),
        subtitleKey: this.attackFlipSubtitleKey(reason, result, results, p),
        subtitleParams: this.attackFlipSubtitleParams(reason, result, results, p),
      });
    }

    // Fallback: still show a generic small overlay so nothing is silently dropped.
    return this.coinFlipOverlay.showAndWait({
      variant: 'small',
      result: result ?? 'HEADS',
      results,
      headerKey: 'GAME.COIN_FLIP.HEADER.GENERIC',
      headerParams: { attack: attackName },
    });
  }

  private statusFlipSubtitleKey(ctx: 'BURNED' | 'ASLEEP', result?: 'HEADS' | 'TAILS'): string {
    if (ctx === 'BURNED') {
      return result === 'HEADS'
        ? 'GAME.COIN_FLIP.SUB.BURNED_HEAL'
        : 'GAME.COIN_FLIP.SUB.BURNED_DAMAGE';
    }
    return result === 'HEADS'
      ? 'GAME.COIN_FLIP.SUB.ASLEEP_WAKE'
      : 'GAME.COIN_FLIP.SUB.ASLEEP_STAY';
  }

  private attackFlipHeaderKey(reason: string): string {
    switch (reason) {
      case 'FLIP_HEADS_BONUS_DAMAGE':   return 'GAME.COIN_FLIP.HEADER.HEADS_BONUS';
      case 'FLIP_TAILS_FAIL':           return 'GAME.COIN_FLIP.HEADER.TAILS_FAIL';
      case 'FLIP_COINS_TIMES_DAMAGE':   return 'GAME.COIN_FLIP.HEADER.COINS_TIMES';
      case 'FLIP_TAILS_SELF_DAMAGE':    return 'GAME.COIN_FLIP.HEADER.TAILS_SELF';
      case 'DISCARD_ENERGY_DEFENDER':   return 'GAME.COIN_FLIP.HEADER.DISCARD_ENERGY';
      case 'ATTACH_DISCARD_ENERGY_ON_FLIP': return 'GAME.COIN_FLIP.HEADER.ATTACH_DISCARD_ENERGY';
      case 'XY1_HANDLER':               return 'GAME.COIN_FLIP.HEADER.GENERIC_ATTACK';
      default:                          return 'GAME.COIN_FLIP.HEADER.GENERIC_ATTACK';
    }
  }

  private attackFlipHeaderParams(
    reason: string,
    attackName: string,
    owner: string,
    payload: Record<string, unknown>,
  ): Record<string, unknown> {
    const params: Record<string, unknown> = { attack: attackName, owner };
    if (reason === 'FLIP_HEADS_BONUS_DAMAGE') {
      params['bonus'] = (payload['bonus'] as number | undefined) ?? 0;
    }
    return params;
  }

  private attackFlipSubtitleKey(
    reason: string,
    result: 'HEADS' | 'TAILS' | undefined,
    results: ('HEADS' | 'TAILS')[] | undefined,
    _payload: Record<string, unknown>,
  ): string {
    switch (reason) {
      case 'FLIP_HEADS_BONUS_DAMAGE':
        return result === 'HEADS'
          ? 'GAME.COIN_FLIP.SUB.HEADS_BONUS_OK'
          : 'GAME.COIN_FLIP.SUB.HEADS_BONUS_FAIL';
      case 'FLIP_TAILS_FAIL':
        return result === 'TAILS'
          ? 'GAME.COIN_FLIP.SUB.TAILS_FAIL_MISS'
          : 'GAME.COIN_FLIP.SUB.TAILS_FAIL_HIT';
      case 'FLIP_COINS_TIMES_DAMAGE':
        return results && results.length > 0
          ? 'GAME.COIN_FLIP.SUB.COINS_TIMES_RESULT'
          : 'GAME.COIN_FLIP.SUB.COINS_TIMES_NONE';
      case 'FLIP_TAILS_SELF_DAMAGE':
        return result === 'TAILS'
          ? 'GAME.COIN_FLIP.SUB.TAILS_SELF_HURT'
          : 'GAME.COIN_FLIP.SUB.TAILS_SELF_SAFE';
      case 'DISCARD_ENERGY_DEFENDER':
        return result === 'HEADS'
          ? 'GAME.COIN_FLIP.SUB.DISCARD_ENERGY_OK'
          : 'GAME.COIN_FLIP.SUB.DISCARD_ENERGY_FAIL';
      case 'ATTACH_DISCARD_ENERGY_ON_FLIP':
        return results && results.length > 0
          ? 'GAME.COIN_FLIP.SUB.ATTACH_DISCARD_ENERGY_RESULT'
          : 'GAME.COIN_FLIP.SUB.ATTACH_DISCARD_ENERGY_NONE';
      case 'XY1_HANDLER':
      default:
        return result === 'HEADS'
          ? 'GAME.COIN_FLIP.SUB.GENERIC_HEADS'
          : 'GAME.COIN_FLIP.SUB.GENERIC_TAILS';
    }
  }

  private attackFlipSubtitleParams(
    reason: string,
    _result: 'HEADS' | 'TAILS' | undefined,
    results: ('HEADS' | 'TAILS')[] | undefined,
    payload: Record<string, unknown>,
  ): Record<string, unknown> {
    if (reason === 'FLIP_COINS_TIMES_DAMAGE') {
      const heads = (payload['headsCount'] as number | undefined)
        ?? (results ? results.filter((r) => r === 'HEADS').length : 0);
      const total = results ? results.length : (payload['coins'] as number | undefined) ?? 0;
      const perHeads = (payload['perHeads'] as number | undefined) ?? 0;
      return { heads, total, perHeads, bonus: heads * perHeads };
    }
    if (reason === 'ATTACH_DISCARD_ENERGY_ON_FLIP') {
      const heads = (payload['headsCount'] as number | undefined)
        ?? (results ? results.filter((r) => r === 'HEADS').length : 0);
      const total = results ? results.length : (payload['coins'] as number | undefined) ?? 0;
      return { heads, total };
    }
    if (reason === 'FLIP_HEADS_BONUS_DAMAGE') {
      return { bonus: (payload['bonus'] as number | undefined) ?? 0 };
    }
    if (reason === 'FLIP_TAILS_SELF_DAMAGE') {
      return { selfDamage: (payload['selfDamage'] as number | undefined) ?? 0 };
    }
    return {};
  }

  onTakePrize(): void {
    this._nextAddFromPrize = true;
    this.onAction({ type: ActionType.TAKE_PRIZE });
  }

  onMulliganBannerDone(): void {
    this.mulliganCeremony.acknowledgeBanner();
  }

  onMulliganRevealContinue(revealId: string): void {
    clearTimeout(this._mulliganRevealTimer);
    this.clearMulliganRevealAutoAckTimer();
    this.mulliganRevealData.set(null);
    this.mulliganWaitingData.set(null);
    this.gameService.processAction(this.gameId, {
      type: ActionType.MULLIGAN_ACK,
      extra: { revealId },
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this._mulliganRevealResolve?.();
    this._mulliganRevealResolve = undefined;
  }

  private schedulePveMulliganRevealAutoAck(revealId: string): void {
    if (!this.isPveGame()) return;
    this.clearMulliganRevealAutoAckTimer();
    this._mulliganRevealAutoAckRevealId = revealId;
    this._mulliganRevealAutoAckTimer = setTimeout(() => {
      if (this._mulliganRevealAutoAckRevealId !== revealId) return;
      if (this.mulliganRevealData()?.revealId !== revealId) return;
      this.onMulliganRevealContinue(revealId);
    }, PVE_MULLIGAN_REVEAL_AUTO_ACK_MS);
  }

  private clearMulliganRevealAutoAckTimer(): void {
    if (this._mulliganRevealAutoAckTimer) {
      clearTimeout(this._mulliganRevealAutoAckTimer);
      this._mulliganRevealAutoAckTimer = undefined;
    }
    this._mulliganRevealAutoAckRevealId = undefined;
  }

  private isPveGame(): boolean {
    const stateMatchType = this.gameState()?.matchType;
    if (stateMatchType) return stateMatchType === 'PVE';
    return this.matchIntroInfo().matchType === 'PVE';
  }

  onMatchStartBannerDone(): void {
    this.matchStartOverlay.acknowledge();
  }

  onTrainerPlayBannerDone(): void {
    this.trainerPlayOverlay.acknowledge();
  }

  onHandAction(action: GameAction): void {
    if (
      (action.type === ActionType.PLACE_BENCH || action.type === ActionType.PLAY_BASIC_POKEMON)
      && action.cardId
    ) {
      const card = this.myHand().find(handCard => handCard.id === action.cardId);
      const handEl = card ? this.findHandCardElement(card.id) : null;
      const slotIndex = this.myBoard()?.bench.length ?? 0;
      const slotEl = document.getElementById(`my-bench-${slotIndex}`);
      if (card && handEl && slotEl) {
        this.flyCardToBenchSlot(
          handEl.getBoundingClientRect(),
          slotEl,
          slotIndex,
          card,
          110,
        );
      }
    }
    this.onAction(action);
  }

  onActiveCardDropped(event: CdkDragDrop<unknown>): void {
    const card = this.cardFromDrop(event);
    if (!card) return;
    const action = this.resolveDropAction(card, 'active', this.myBoard()?.active ?? null);
    if (action) {
      this.showActionFeedback(this.translate.instant('GAME.BOARD.APPLYING_ACTION'));
      if (action.type === ActionType.ATTACH_ENERGY && action.targetPokemonId) {
        const fromRect = this.dropPointToRect(event, card);
        const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
        this.triggerEnergyAttachFlight(card.id, action.targetPokemonId, fromRect, imageUrl);
      } else if (action.type === ActionType.EVOLVE_POKEMON) {
        const fromRect = this.dropPointToRect(event, card);
        const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
        const imageLargeUrl = card.imageLargeUrl || undefined;
        this._pendingEvolveFromInfo = { fromRect, imageUrl, imageLargeUrl, subtypes: card.subtypes ?? [] };
      } else if (action.type === ActionType.PLACE_ACTIVE) {
        this.flyCardToActiveSlot(this.dropPointToRect(event, card), card, 40);
      }
      this.optimisticallyRemoveHandCard(card.id);
      this.onAction(action);
    } else {
      this.showActionFeedback(this.translate.instant('GAME.BOARD.CANNOT_PLAY_THERE'));
    }
  }

  onBenchCardDropped(event: { event: CdkDragDrop<unknown>; slotIndex: number }): void {
    const card = this.cardFromDrop(event.event);
    if (!card) return;
    const target = this.myBoard()?.bench[event.slotIndex] ?? null;
    const action = this.resolveDropAction(card, 'bench', target);
    if (action) {
      this.showActionFeedback(this.translate.instant('GAME.BOARD.APPLYING_ACTION'));
      if (action.type === ActionType.ATTACH_ENERGY && action.targetPokemonId) {
        // Energy uses the arc flight (lands smaller, peaks higher) — visually
        // distinct from a "play to bench" linear slot drop.
        const fromRect = this.dropPointToRect(event.event, card);
        const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
        this.triggerEnergyAttachFlight(card.id, action.targetPokemonId, fromRect, imageUrl);
      } else if (action.type === ActionType.EVOLVE_POKEMON) {
        // Evolution: stash the from-info so the overlay coordinator can fire
        // a pre-flight arc from hand to target before the glow build-up.
        const fromRect = this.dropPointToRect(event.event, card);
        const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
        const imageLargeUrl = card.imageLargeUrl || undefined;
        this._pendingEvolveFromInfo = { fromRect, imageUrl, imageLargeUrl, subtypes: card.subtypes ?? [] };
      } else if (
        action.type === ActionType.PLACE_BENCH
        || action.type === ActionType.PLAY_BASIC_POKEMON
      ) {
        // The backend stores the bench as a compact list, so a newly played
        // Pokemon always occupies the first free visual slot regardless of
        // which empty drop target received the pointer. Start the clone at the
        // actual release point, but fly it to the slot the state will render.
        const destinationIndex = this.myBoard()?.bench.length ?? 0;
        const destination = document.getElementById(`my-bench-${destinationIndex}`);
        if (destination) {
          this.flyCardToBenchSlot(
            this.dropPointToRect(event.event, card),
            destination,
            destinationIndex,
            card,
            40,
          );
        }
      } else {
        this.flyCardLinearlyToBenchSlot(event.event, event.slotIndex, card);
      }
      this.optimisticallyRemoveHandCard(card.id);
      this.onAction(action);
    } else {
      this.showActionFeedback(this.translate.instant('GAME.BOARD.CANNOT_PLAY_THERE'));
    }
  }

  /**
   * EVOLVE_POKEMON visual coordination: mounts a glow overlay on the target,
   * awaits the BE outcome (or a safety timeout), and either reveals the new
   * sprite (commit) or rejects with a shake + a card flight back to the hand.
   * Fire-and-forget; failures degrade silently — the BE's STATE_SYNC remains
   * the source of truth.
   */
  private async runEvolutionOverlay(
    targetInstanceId: string,
    cardId: string | undefined,
    txId: string,
  ): Promise<void> {
    const targetEl = this.findInPlayElement(targetInstanceId);
    if (!targetEl) return;

    // Consume the stash captured by the call site (drop or tap handler) — it
    // holds the from-rect + image needed for the pre-flight arc. Cleared
    // immediately so a subsequent action doesn't reuse stale info.
    const fromInfo = this._pendingEvolveFromInfo;
    this._pendingEvolveFromInfo = null;

    // Pre-flight: the evolution card flies in an arc from the hand to the
    // target slot, landing at full slot size. The clone disappears; the slot
    // still shows the OLD sprite. Build-up + commit then mask the swap.
    if (fromInfo) {
      const slotRect = targetEl.getBoundingClientRect();
      if (slotRect.width > 0 && slotRect.height > 0) {
        await this.cardFlight.flyCardArc({
          fromRect: fromInfo.fromRect,
          toRect: slotRect,
          cardImageUrl: fromInfo.imageUrl,
          arcPeakPx: 120,
          durationS: 0.42,
        });
      }
    }

    // Resolve base-pokemon card URL and name from current board state.
    const board = this.myBoard();
    const basePokemon =
      board?.active?.instanceId === targetInstanceId
        ? board.active
        : board?.bench.find(p => p.instanceId === targetInstanceId) ?? null;
    const baseCardUrl = basePokemon?.imageSmallUrl
      || (basePokemon ? `/api/cards/${basePokemon.cardId}/image/small` : '');
    const evoCardUrl = fromInfo?.imageLargeUrl ?? fromInfo?.imageUrl
      ?? (cardId ? `/api/cards/${cardId}/image/small` : '');

    const controller = this.evolutionOverlay.start(
      targetEl,
      baseCardUrl,
      evoCardUrl,
      basePokemon?.name,
      fromInfo?.subtypes,
    );
    const buildup = new Promise<void>(r => setTimeout(r, 320));
    const outcomeP = this.pendingAction.awaitOutcome(txId);

    try {
      const [outcome] = await Promise.all([outcomeP, buildup]);
      if (outcome === 'committed') {
        await controller.commit();
      } else {
        const flight = cardId
          ? this.flyEvolveCardBackToHand(targetEl, cardId)
          : Promise.resolve();
        await Promise.all([controller.reject(), flight]);
      }
    } finally {
      controller.dispose();
    }
  }

  private findInPlayElement(instanceId: string): HTMLElement | null {
    return (
      document.getElementById(`active-${instanceId}`) ??
      document.getElementById(`my-bench-${instanceId}`)
    );
  }

  /**
   * Locate any in-play pokemon's DOM element by instanceId, including the
   * opponent's pieces. Player active uses `active-{id}`, both benches use
   * `{my|opp}-bench-{id}`, and the opponent active is the static
   * `opp-active-drop` (only one exists at a time).
   */
  private findAnyInPlayElement(instanceId: string): HTMLElement | null {
    return (
      document.getElementById(`active-${instanceId}`) ??
      document.getElementById(`my-bench-${instanceId}`) ??
      document.getElementById(`opp-bench-${instanceId}`) ??
      (this.opponentBoard()?.active?.instanceId === instanceId
        ? document.getElementById('opp-active-drop')
        : null)
    );
  }

  /**
   * Spawn a glowing energy orb on the card-flight-layer and tween it in an
   * arc from the attacker's center to the defender's center. The orb fades
   * out and an impact pulse expands on the defender's slot on arrival. Total
   * duration ~450ms — synchronizes with the damage floater that the BE
   * publishes ~150-300ms after the ATTACK_DECLARED.
   */
  private startAttackChargeEffect(attackerInstanceId: string): void {
    this.stopAttackChargeEffect();
    const attackerEl = this.findAnyInPlayElement(attackerInstanceId);
    if (!attackerEl) return;

    const rect = attackerEl.getBoundingClientRect();
    const pad = 22;
    const w = Math.round(rect.width  + pad * 2);
    const h = Math.round(rect.height + pad * 2);

    const canvas = document.createElement('canvas');
    canvas.style.cssText = [
      'position:fixed',
      `top:${rect.top - pad}px`,
      `left:${rect.left - pad}px`,
      `width:${w}px`,
      `height:${h}px`,
      'pointer-events:none',
      'z-index:1499',
    ].join(';');
    document.body.appendChild(canvas);

    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(0x000000, 0);

    const scene  = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(0, w, 0, h, -1, 1);

    // Circular soft-disk sprite via an off-screen canvas
    const diskCanvas = document.createElement('canvas');
    diskCanvas.width  = 32;
    diskCanvas.height = 32;
    const dctx = diskCanvas.getContext('2d')!;
    const grd = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0,   'rgba(255,255,255,1)');
    grd.addColorStop(0.45,'rgba(255,255,255,0.7)');
    grd.addColorStop(1,   'rgba(255,255,255,0)');
    dctx.fillStyle = grd;
    dctx.fillRect(0, 0, 32, 32);
    const sprite = new THREE.CanvasTexture(diskCanvas);

    const COUNT = 72;
    const positions = new Float32Array(COUNT * 3);
    const colors    = new Float32Array(COUNT * 3);
    const sizes     = new Float32Array(COUNT);

    const px      = new Float32Array(COUNT);
    const py      = new Float32Array(COUNT);
    const pvx     = new Float32Array(COUNT);
    const pvy     = new Float32Array(COUNT);
    const life    = new Float32Array(COUNT);
    const maxLife = new Float32Array(COUNT);

    const resetParticle = (i: number) => {
      // Spawn along bottom 40 % and lower sides of the card area
      const zone = Math.random();
      if (zone < 0.55) {
        px[i]  = pad + rect.width * (0.1 + Math.random() * 0.8);
        py[i]  = pad + rect.height * (0.62 + Math.random() * 0.38);
      } else if (zone < 0.78) {
        px[i]  = pad + rect.width * Math.random() * 0.22;
        py[i]  = pad + rect.height * (0.38 + Math.random() * 0.62);
      } else {
        px[i]  = pad + rect.width * (0.78 + Math.random() * 0.22);
        py[i]  = pad + rect.height * (0.38 + Math.random() * 0.62);
      }
      pvx[i]    = (Math.random() - 0.5) * 0.55;
      pvy[i]    = 0.7 + Math.random() * 1.2; // upward in screen coords (+y = up in our flip)
      life[i]   = Math.random(); // stagger initial phase
      maxLife[i]= 55 + Math.random() * 45;   // frames
    };

    for (let i = 0; i < COUNT; i++) resetParticle(i);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color',    new THREE.BufferAttribute(colors,    3));
    geo.setAttribute('size',     new THREE.BufferAttribute(sizes,     1));

    const mat = new THREE.PointsMaterial({
      size: 10,
      map: sprite,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: false,
    });

    scene.add(new THREE.Points(geo, mat));

    let animId = 0;
    let alive  = true;

    const tick = () => {
      if (!alive) return;
      animId = requestAnimationFrame(tick);

      for (let i = 0; i < COUNT; i++) {
        life[i] += 1;
        if (life[i] >= maxLife[i]) { resetParticle(i); life[i] = 0; }

        const t = life[i] / maxLife[i]; // 0 → 1
        px[i] += pvx[i];
        py[i] += pvy[i];
        pvx[i] += (Math.random() - 0.5) * 0.07; // turbulence

        // Y is flipped: ortho camera top=0, bottom=h → particles rise toward top
        positions[i * 3]     = px[i];
        positions[i * 3 + 1] = h - py[i];
        positions[i * 3 + 2] = 0;

        // alpha: ramp in then ramp out
        const alpha = t < 0.25 ? t / 0.25 : t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;

        // color bands: gold → amber → orange-red
        let r: number, g: number, b: number;
        if (t < 0.30) { r = 1;    g = 0.88; b = 0.28; } // bright gold
        else if (t < 0.55) { r = 1; g = 0.60; b = 0.08; } // amber
        else { r = 1; g = Math.max(0, 0.30 - (t - 0.55) * 1.5); b = 0; } // orange → red

        colors[i * 3]     = r * alpha;
        colors[i * 3 + 1] = g * alpha;
        colors[i * 3 + 2] = b * alpha;

        // particles shrink as they age and rise
        sizes[i] = (14 - t * 9) * (0.7 + Math.random() * 0.3);
      }

      (geo.attributes['position'] as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes['color']    as THREE.BufferAttribute).needsUpdate = true;
      (geo.attributes['size']     as THREE.BufferAttribute).needsUpdate = true;
      renderer.render(scene, camera);
    };
    tick();

    const vibTween = gsap.to(attackerEl, {
      keyframes: [
        { x:  2.5, y: -1.5, duration: 0.06 },
        { x: -2.0, y:  1.5, duration: 0.06 },
        { x:  1.5, y:  2.0, duration: 0.06 },
        { x:  0,   y:  0,   duration: 0.06 },
      ],
      repeat: -1,
      delay: 0.35,
    });

    this.chargingSound.currentTime = 0;
    this.chargingSound.volume = 0.55;
    this.chargingSound.loop = false;
    this.chargingSound.play().catch(() => {});

    // Cleanup stops THREE + vibration only — audio is handled separately
    this._chargeCleanup = () => {
      alive = false;
      cancelAnimationFrame(animId);
      vibTween.kill();
      gsap.killTweensOf(attackerEl);
      gsap.set(attackerEl, { clearProps: 'x,y' });
      geo.dispose();
      mat.dispose();
      sprite.dispose();
      renderer.forceContextLoss();
      renderer.dispose();
      canvas.remove();
    };
  }

  private stopAttackChargeEffect(): void {
    if (this._chargeCleanup) {
      this._chargeCleanup();
      this._chargeCleanup = null;
    }
    this.fadeOutChargingSound();
  }

  private fadeOutChargingSound(): void {
    if (this.chargingSound.paused) return;
    gsap.killTweensOf(this.chargingSound);
    gsap.to(this.chargingSound, {
      volume: 0,
      duration: 0.4,
      ease: 'power2.in',
      onComplete: () => {
        this.chargingSound.pause();
        this.chargingSound.currentTime = 0;
        this.chargingSound.volume = 0.55;
      },
    });
  }

  private playAttackProjectile(attackerInstanceId: string, defenderInstanceId: string): void {
    const attackerEl = this.findAnyInPlayElement(attackerInstanceId);
    const defenderEl = this.findAnyInPlayElement(defenderInstanceId);
    if (!attackerEl || !defenderEl) return;

    const layer = document.getElementById('card-flight-layer');
    if (!layer) return;

    const a = attackerEl.getBoundingClientRect();
    const d = defenderEl.getBoundingClientRect();
    if (a.width === 0 || d.width === 0) return;

    const fromX = a.left + a.width / 2;
    const fromY = a.top + a.height / 2;
    const toX = d.left + d.width / 2;
    const toY = d.top + d.height / 2;

    // Lunge: tilt the attacker card toward the defender, then spring back.
    const dx = toX - fromX;
    const dy = toY - fromY;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const lx = (dx / len) * 18;
    const ly = (dy / len) * 18;
    gsap.timeline()
      .to(attackerEl, { x: lx, y: ly, scaleX: 0.93, scaleY: 1.06, duration: 0.18, ease: 'power3.out' })
      .to(attackerEl, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: 0.48, ease: 'elastic.out(1, 0.5)' });

    // Resolve the attacker's primary type so the projectile reads as the
    // correct elemental attack (Fire → orange flame, Water → blue droplet,
    // Lightning → yellow bolt, etc). Falls back to Colorless.
    const attackerType = this.findInPlayPrimaryType(attackerInstanceId) ?? 'Colorless';
    const glyph = ATTACK_PROJECTILE_GLYPH[attackerType] ?? ATTACK_PROJECTILE_GLYPH['Colorless'];

    const size = 36;
    const orb = document.createElement('div');
    orb.className = 'attack-projectile';
    orb.dataset['type'] = attackerType;
    orb.textContent = glyph;
    orb.style.width = `${size}px`;
    orb.style.height = `${size}px`;
    layer.appendChild(orb);

    // Impact pulse: a ring that expands on the defender's slot when the orb arrives.
    const impact = document.createElement('div');
    impact.className = 'attack-impact';
    impact.dataset['type'] = attackerType;
    impact.style.width = `${Math.max(56, d.width * 0.7)}px`;
    impact.style.height = `${Math.max(56, d.height * 0.7)}px`;
    layer.appendChild(impact);

    // Trailing burst: 4 emoji particles fire from the impact point outward
    // (only sticks for ~360ms after impact). Reads as "splash" / "sparks" /
    // "embers" depending on the elemental type.
    const burstParticles: HTMLElement[] = [];
    for (let i = 0; i < 4; i++) {
      const p = document.createElement('div');
      p.className = 'attack-burst';
      p.dataset['type'] = attackerType;
      p.textContent = glyph;
      layer.appendChild(p);
      burstParticles.push(p);
    }

    const midX = (fromX + toX) / 2;
    // Arc peaks above the midpoint by ~80px so the trajectory reads as an
    // overhead lob even when attacker and defender are at similar y values.
    const midY = (fromY + toY) / 2 - 80;

    // Position the orb at its starting point (center-anchored via transform).
    gsap.set(orb, {
      x: fromX - size / 2,
      y: fromY - size / 2,
      scale: 0.4,
      autoAlpha: 0,
      force3D: true,
    });
    gsap.set(impact, {
      x: toX - impact.offsetWidth / 2,
      y: toY - impact.offsetHeight / 2,
      scale: 0.2,
      autoAlpha: 0,
      force3D: true,
    });

    const cleanup = () => {
      orb.remove();
      impact.remove();
      burstParticles.forEach(p => p.remove());
    };

    const tl = gsap.timeline({ onComplete: cleanup, onInterrupt: cleanup })
      // Charge up at attacker (80ms): scale + fade in.
      .to(orb, { scale: 1, autoAlpha: 1, duration: 0.08, ease: 'sine.out' })
      // Arc to midpoint (180ms).
      .to(orb, {
        x: midX - size / 2,
        y: midY - size / 2,
        scale: 1.2,
        duration: 0.18,
        ease: 'sine.out',
      })
      // Drop into defender (160ms).
      .to(orb, {
        x: toX - size / 2,
        y: toY - size / 2,
        scale: 1.4,
        duration: 0.16,
        ease: 'sine.in',
      })
      // Impact ring + orb burst.
      .to(orb, { autoAlpha: 0, scale: 2.2, duration: 0.18, ease: 'power2.out' })
      .to(impact, { autoAlpha: 1, scale: 1, duration: 0.18, ease: 'power2.out' }, '<')
      .to(impact, { autoAlpha: 0, scale: 1.6, duration: 0.22, ease: 'power2.in' });

    // Burst particles: kick out radially from the defender's center on impact.
    // Hand-placed offsets give the splash some asymmetry so it doesn't read as
    // a perfect cross.
    const burstOffsets = [
      { dx: -34, dy: -22 },
      { dx:  36, dy: -18 },
      { dx: -28, dy:  30 },
      { dx:  30, dy:  34 },
    ];
    burstParticles.forEach((part, i) => {
      const off = burstOffsets[i];
      gsap.set(part, {
        x: toX - 12,
        y: toY - 12,
        scale: 0.4,
        autoAlpha: 0,
        force3D: true,
      });
      // Time burst start to coincide with the impact ring (after orb arrival
      // ~420ms into the timeline, but using absolute delay keeps it simple).
      tl.to(part, {
        x: toX - 12 + off.dx,
        y: toY - 12 + off.dy,
        scale: 1.1,
        autoAlpha: 1,
        duration: 0.16,
        ease: 'power2.out',
      }, 0.42 + i * 0.02)
        .to(part, {
          x: toX - 12 + off.dx * 1.6,
          y: toY - 12 + off.dy * 1.6 + 8, // slight gravity
          scale: 0.6,
          autoAlpha: 0,
          duration: 0.24,
          ease: 'power2.in',
        }, '>');
    });
  }

  /**
   * Resolve the primary type of an in-play pokemon (`types[0]`) by searching
   * both player's and opponent's active/bench. Returns null if not found —
   * the projectile then falls back to Colorless.
   */
  /**
   * Returns true when the attack only affects the attacker's side and never
   * touches the opponent (heal-self, attach-from-discard, etc.). Used to skip
   * the projectile + combat-hit visuals for support attacks like Corsola's
   * Refresh or Lapras's Seafaring.
   */
  private attackExpectsDamage(attackerInstanceId: string, attackName: string): boolean {
    if (!attackerInstanceId || !attackName) return false;
    const candidates: (InPlayPokemonDTO | null | undefined)[] = [
      this.myBoard()?.active,
      ...(this.myBoard()?.bench ?? []),
      this.opponentBoard()?.active,
      ...(this.opponentBoard()?.bench ?? []),
    ];
    for (const c of candidates) {
      if (!c || c.instanceId !== attackerInstanceId) continue;
      const def = c.attacks?.find(a => a.name === attackName);
      if (!def) return false;
      if (isEffectOnlyMove(def)) return false;
      return (def.baseDamage ?? 0) > 0;
    }
    return false;
  }

  private isSelfTargetedAttack(attackerInstanceId: string, attackName: string): boolean {
    if (!attackerInstanceId || !attackName) return false;
    const candidates: (InPlayPokemonDTO | null | undefined)[] = [
      this.myBoard()?.active,
      ...(this.myBoard()?.bench ?? []),
      this.opponentBoard()?.active,
      ...(this.opponentBoard()?.bench ?? []),
    ];
    for (const c of candidates) {
      if (!c || c.instanceId !== attackerInstanceId) continue;
      const def = c.attacks?.find(a => a.name === attackName);
      return isEffectOnlyMove(def);
    }
    return false;
  }

  private findInPlayPrimaryType(instanceId: string): string | null {
    const candidates: (InPlayPokemonDTO | null | undefined)[] = [
      this.myBoard()?.active,
      ...(this.myBoard()?.bench ?? []),
      this.opponentBoard()?.active,
      ...(this.opponentBoard()?.bench ?? []),
    ];
    for (const c of candidates) {
      if (c && c.instanceId === instanceId) return c.types?.[0] ?? null;
    }
    return null;
  }

  /**
   * GSAP iter 4 — arc flight for ATTACH_ENERGY. Lands as a smaller clone on the
   * target Pokémon's slot. The energy pip (animated separately by the bench/
   * active components when the predictor flips attachedEnergies) becomes visible
   * around the same time the clone fades, so the user reads the sequence as
   * "carta vuela → energía queda atachada".
   */
  private triggerEnergyAttachFlight(
    cardId: string,
    targetInstanceId: string,
    fromRect: DOMRect,
    cardImageUrl: string,
  ): void {
    const targetEl = this.findInPlayElement(targetInstanceId);
    if (!targetEl) return;
    if (fromRect.width === 0 || fromRect.height === 0) return;

    const slotRect = targetEl.getBoundingClientRect();
    if (slotRect.width === 0 || slotRect.height === 0) return;

    // Energy lands smaller than the Pokémon it attaches to (~55% of slot width),
    // centered slightly below mid-slot so the arc visually meets the energy-pip
    // area at the bottom of the card.
    const landingScale = 0.55;
    const landingW = slotRect.width * landingScale;
    const landingH = slotRect.height * landingScale;
    const toRect = new DOMRect(
      slotRect.left + slotRect.width / 2 - landingW / 2,
      slotRect.top + slotRect.height * 0.62 - landingH / 2,
      landingW,
      landingH,
    );

    void this.cardFlight.flyCardArc({
      fromRect,
      toRect,
      cardImageUrl,
      arcPeakPx: 100,
      durationS: 0.5,
      landingBounce: true,
    });
  }

  /** Tap-flow helper: look up a hand-card element by id to derive its rect. */
  private findHandCardElement(cardId: string): HTMLElement | null {
    return document.querySelector<HTMLElement>(`.hand-card[data-card-id="${cardId}"]`);
  }

  /** Resolves the from-rect from the hand DOM and fires the arc flight. */
  private triggerEnergyAttachFlightFromTap(card: Card, targetInstanceId: string): void {
    const handEl = this.findHandCardElement(card.id);
    if (!handEl) return;
    const fromRect = handEl.getBoundingClientRect();
    const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
    this.triggerEnergyAttachFlight(card.id, targetInstanceId, fromRect, imageUrl);
  }

  /** Captures the evolution card's resting hand-rect for the pre-flight. */
  private stashEvolveFromTap(card: Card): void {
    const handEl = this.findHandCardElement(card.id);
    if (!handEl) return;
    const fromRect = handEl.getBoundingClientRect();
    const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
    const imageLargeUrl = card.imageLargeUrl || undefined;
    this._pendingEvolveFromInfo = { fromRect, imageUrl, imageLargeUrl, subtypes: card.subtypes ?? [] };
  }

  /**
   * Fires N staggered arc flights of card-backs from the side's deck anchor to
   * its prize-stack anchor (match-start sequence). The prize-stack DOM
   * receives count=N atomically via STATE_SYNC at roughly the same time, so
   * the flights visually "land into" the appearing pile.
   */
  private triggerPrizesSetupFlights(side: 'player' | 'opponent', count: number): void {
    const deckAnchor =
      side === 'player' ? this.myDeckAnchor?.nativeElement : this.oppDeckAnchor?.nativeElement;
    const prizesAnchor =
      side === 'player' ? this.myPrizesAnchor?.nativeElement : this.oppPrizesAnchor?.nativeElement;
    if (!deckAnchor || !prizesAnchor) return;

    const stepMs = 140;
    for (let i = 0; i < count; i++) {
      const handle = setTimeout(
        () => {
          this._drawFlightHandles = this._drawFlightHandles.filter(h => h !== handle);
          this.fireSinglePrizeSetupFlight(deckAnchor, prizesAnchor);
        },
        i * stepMs,
      );
      this._drawFlightHandles.push(handle);
    }
  }

  private fireSinglePrizeSetupFlight(deckAnchor: HTMLElement, prizesAnchor: HTMLElement): void {
    const deckCardEl = deckAnchor.querySelector('.pile--deck .card-slot') as HTMLElement | null;
    const fromRect = (deckCardEl ?? deckAnchor).getBoundingClientRect();
    const prizesRect = prizesAnchor.getBoundingClientRect();
    if (fromRect.width === 0 || prizesRect.width === 0) return;

    // Keep the flying card the same visual size as the deck/prize card.
    const landingW = fromRect.width;
    const landingH = fromRect.height;
    const toRect = new DOMRect(
      prizesRect.left + prizesRect.width / 2 - landingW / 2,
      prizesRect.top + prizesRect.height / 2 - landingH / 2,
      landingW,
      landingH,
    );

    void this.cardFlight.flyCardArc({
      fromRect,
      toRect,
      cardImageUrl: '/card-back.png',
      arcPeakPx: 65,
      durationS: 0.5,
    });
  }

  private triggerOpponentDrawFlight(): void {
    const deckEl = this.oppDeckAnchor?.nativeElement;
    const handEl = this.oppHandAnchor?.nativeElement;
    if (!deckEl || !handEl) return;
    const fromRect = deckEl.getBoundingClientRect();
    const handRect = handEl.getBoundingClientRect();
    // The opponent's hand is a small chip; aim for a card-size landing
    // centered on it so the arc reads as "card slotted into hand".
    const targetW = Math.max(48, fromRect.width * 0.55);
    const targetH = Math.max(64, fromRect.height * 0.55);
    const toRect = new DOMRect(
      handRect.left + handRect.width / 2 - targetW / 2,
      handRect.top + handRect.height / 2 - targetH / 2,
      targetW,
      targetH,
    );
    // Arc peaks ~90px above the linear midpoint (opponent draws from above so
    // the arc goes "up-then-down" relative to them = "down-then-up" for us).
    void this.cardFlight.flyCardArc({
      fromRect,
      toRect,
      cardImageUrl: '/card-back.png',
      arcPeakPx: 80,
      durationS: 0.55,
    });
  }

  private flyEvolveCardBackToHand(targetEl: HTMLElement, cardId: string): Promise<void> {
    const handEl = this.myHandAnchor?.nativeElement;
    if (!handEl) return Promise.resolve();
    const fromRect = targetEl.getBoundingClientRect();
    const handRect = handEl.getBoundingClientRect();
    const toRect = new DOMRect(
      handRect.left + handRect.width / 2 - fromRect.width / 2,
      handRect.top + handRect.height / 2 - fromRect.height / 2,
      fromRect.width,
      fromRect.height,
    );
    return this.cardFlight.flyCardToRect({
      fromRect,
      toRect,
      cardImageUrl: `/api/cards/${cardId}/image/small`,
      durationS: 0.42,
      ease: 'power2.in',
    });
  }

  /** Builds a from-rect approximating the drag preview's position at release. */
  private dropPointToRect(event: CdkDragDrop<unknown>, _card: Card): DOMRect {
    const sourceEl = event.item.element.nativeElement as HTMLElement;
    const sourceRect = sourceEl.getBoundingClientRect();
    const drop = event.dropPoint;
    return new DOMRect(
      drop.x - sourceRect.width / 2,
      drop.y - sourceRect.height / 2,
      sourceRect.width,
      sourceRect.height,
    );
  }

  private flyCardLinearlyToBenchSlot(
    event: CdkDragDrop<unknown>,
    slotIndex: number,
    card: Card,
  ): void {
    const toElement = event.container.element.nativeElement as HTMLElement;
    const fromRect = this.dropPointToRect(event, card);
    if (fromRect.width === 0 || fromRect.height === 0) return;
    const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;

    this.landingBenchSlotIndex.set(slotIndex);
    this.cardFlight
      .flyCardToBench({ fromRect, toElement, cardImageUrl: imageUrl })
      .finally(() => {
        if (this.landingBenchSlotIndex() === slotIndex) {
          this.landingBenchSlotIndex.set(null);
        }
      });
  }

  /**
   * Arc flight for placing a Basic Pokemon on the bench. Mirrors PLACE_ACTIVE:
   * drag drops use a compact arc, while the hand button uses a higher throw.
   */
  private flyCardToBenchSlot(
    fromRect: DOMRect,
    toElement: HTMLElement,
    slotIndex: number,
    card: Card,
    arcPeakPx: number,
  ): void {
    const slotRect = toElement.getBoundingClientRect();
    if (
      fromRect.width === 0
      || fromRect.height === 0
      || slotRect.width === 0
      || slotRect.height === 0
    ) {
      return;
    }
    const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
    const durationS = arcPeakPx > 80 ? 0.44 : 0.22;

    this.landingBenchSlotIndex.set(slotIndex);
    void this.cardFlight.flyCardArc({
      fromRect,
      toRect: slotRect,
      cardImageUrl: imageUrl,
      arcPeakPx,
      durationS,
      landingBounce: true,
    }).finally(() => {
      if (this.landingBenchSlotIndex() === slotIndex) {
        this.landingBenchSlotIndex.set(null);
      }
    });
  }

  /**
   * Arc flight for PLACE_ACTIVE: clone travels from the card's origin rect
   * to the player's active slot with a bounce settle on landing.
   * Hides the slot via landingActive counter while the clone is in the air.
   */
  /**
   * Self-initiated bench→active swaps (RETREAT, REPLACE_ACTIVE_AFTER_KO,
   * SELECT_SWITCH_TARGET) apply an optimistic predictor that removes the
   * target from the bench before the ACTIVE_REPLACED event arrives. Capture
   * the source rect here, fire the flight now, and tag the instance id so
   * the event handler doesn't fire a second clone.
   */
  private maybeStartBenchToActiveFlight(action: GameAction): void {
    if (
      action.type !== ActionType.RETREAT &&
      action.type !== ActionType.REPLACE_ACTIVE_AFTER_KO &&
      action.type !== ActionType.SELECT_SWITCH_TARGET
    ) {
      return;
    }
    const instanceId = action.targetPokemonId;
    if (!instanceId) return;
    const pokemon = this.myBoard()?.bench.find(b => b?.instanceId === instanceId) ?? null;
    if (!pokemon) return;
    const fromEl = document.getElementById(`my-bench-${instanceId}`);
    const toEl = this.myActiveAnchor?.nativeElement ?? null;
    if (!fromEl || !toEl) return;
    const fromRect = fromEl.getBoundingClientRect();
    const toRect = toEl.getBoundingClientRect();
    if (toRect.width === 0 || toRect.height === 0) return;

    this._benchActiveFlightFired.add(instanceId);
    this.landingActive.update(n => n + 1);
    void this.cardFlight.flyCardArc({
      fromRect,
      toRect,
      cardImageUrl: `/api/cards/${pokemon.cardId}/image/small`,
      arcPeakPx: 60,
      durationS: 0.4,
      landingBounce: true,
    }).finally(() => {
      this.landingActive.update(n => Math.max(0, n - 1));
    });
  }

  private flyCardToActiveSlot(fromRect: DOMRect, card: Card, arcPeakPx: number): void {
    const activeEl = this.myActiveAnchor?.nativeElement;
    if (!activeEl) return;
    const slotRect = activeEl.getBoundingClientRect();
    if (slotRect.width === 0 || slotRect.height === 0) return;
    const imageUrl = card.imageSmallUrl || `/api/cards/${card.id}/image/small`;
    const durationS = arcPeakPx > 80 ? 0.44 : 0.22;

    this.landingActive.update(n => n + 1);
    void this.cardFlight.flyCardArc({
      fromRect,
      toRect: slotRect,
      cardImageUrl: imageUrl,
      arcPeakPx,
      durationS,
      landingBounce: true,
    }).finally(() => {
      this.landingActive.update(n => Math.max(0, n - 1));
    });
  }

  private showActionFeedback(message: string): void {
    this.actionFeedback.set(message);
    setTimeout(() => this.actionFeedback.set(null), 1200);
  }

  /** Builds and sends the right action when a hand card is tapped, based on phase. */
  onHandCardClicked(card: Card): void {
    if (!this.handPlayable()) return;
    const action = this.resolveHandAction(card);
    if (!action) return;

    if (action.type === ActionType.PLAY_ITEM || action.type === ActionType.PLAY_SUPPORTER) {
      const prompt = requiredPromptFor(card);
      if (prompt === 'PICK_OWN_POKEMON' || prompt === 'PICK_OWN_BENCH') {
        this.pendingTargetAction.set({ card, actionType: action.type });
        return;
      }
      if (prompt === 'PICK_OPPONENT_BENCH') {
        this.pendingOpponentTarget.set({ card, actionType: action.type });
        return;
      }
      if (prompt === 'BROWSE_DECK' || prompt === 'BROWSE_DISCARD') {
        this.pendingBrowserAction.set({ card, promptType: prompt });
        this.openBrowserFor(card, prompt);
        return;
      }
      this.onAction(action);
      return;
    }

    const needsTarget = [ActionType.ATTACH_ENERGY, ActionType.EVOLVE_POKEMON, ActionType.PLAY_TOOL]
      .includes(action.type);
    if (needsTarget) {
      this.pendingTargetAction.set({ card, actionType: action.type });
      return;
    }
    if (action.type === ActionType.PLACE_ACTIVE) {
      const handEl = this.findHandCardElement(card.id);
      if (handEl) {
        this.flyCardToActiveSlot(handEl.getBoundingClientRect(), card, 110);
      }
    }
    this.onAction(action);
  }

  private resolveHandAction(card: Card): GameAction | null {
    const subs = card.subtypes ?? [];
    const isBasicPokemon = isPokemonSupertype(card.supertype)
      && subs.includes('Basic')
      && !subs.includes('Restored')
      && !card.evolvesFrom;

    if (this.isSetup()) {
      if (!isBasicPokemon) return null;
      if (this.hasActive() && this.benchSlotsRemaining() === 0) return null;
      return {
        type: this.hasActive() ? ActionType.PLACE_BENCH : ActionType.PLACE_ACTIVE,
        cardId: card.id,
      };
    }

    if (card.supertype === 'Energy') {
      const activeId = this.myBoard()?.active?.instanceId;
      if (!activeId) return null;
      return { type: ActionType.ATTACH_ENERGY, cardId: card.id, targetPokemonId: activeId };
    }
    if (isPokemonSupertype(card.supertype)) {
      if (isBasicPokemon) {
        return { type: ActionType.PLAY_BASIC_POKEMON, cardId: card.id };
      }
      // Evolution: only actionable if there is at least one eligible target in play
      if (!this.hasEligibleEvolveTarget(card)) return null;
      return { type: ActionType.EVOLVE_POKEMON, cardId: card.id };
    }
    if (card.supertype === 'Trainer') {
      let type = ActionType.PLAY_ITEM;
      if (hasSubtype(card, 'Pokemon Tool')) type = ActionType.PLAY_TOOL;
      else if (hasSubtype(card, 'Supporter')) type = ActionType.PLAY_SUPPORTER;
      else if (hasSubtype(card, 'Stadium')) type = ActionType.PLAY_STADIUM;
      return { type, cardId: card.id };
    }
    return null;
  }

  /** Returns true if at least one of my in-play Pokémon is a valid evolution target for this card. */
  private hasEligibleEvolveTarget(card: Card): boolean {
    const board = this.myBoard();
    if (!board) return false;
    const isMega = (card.subtypes ?? []).some(s => s.toLowerCase() === 'mega');
    const all = [...(board.active ? [board.active] : []), ...(board.bench ?? [])];
    return all.some(p =>
      p.name === card.evolvesFrom &&
      p.turnsInPlay >= 1 &&
      !p.evolvedThisTurn &&
      (!isMega || p.ex)
    );
  }

  private resolveDropAction(
    card: Card,
    destination: 'active' | 'bench',
    target: InPlayPokemonDTO | null
  ): GameAction | null {
    if (!this.handPlayable()) return null;

    const subs = card.subtypes ?? [];
    const isBasicPokemon = isPokemonSupertype(card.supertype)
      && subs.includes('Basic')
      && !subs.includes('Restored')
      && !card.evolvesFrom;

    if (this.isSetup()) {
      if (!isBasicPokemon) return null;
      if (destination === 'active' && !this.hasActive()) {
        return { type: ActionType.PLACE_ACTIVE, cardId: card.id };
      }
      if (destination === 'bench' && this.hasActive() && !target && this.benchSlotsRemaining() > 0) {
        return { type: ActionType.PLACE_BENCH, cardId: card.id };
      }
      return null;
    }

    if (destination === 'bench' && !target) {
      if (isBasicPokemon && this.benchSlotsRemaining() > 0) {
        return { type: ActionType.PLAY_BASIC_POKEMON, cardId: card.id };
      }
      return null;
    }

    if (!target) return null;

    if (card.supertype === 'Energy') {
      return { type: ActionType.ATTACH_ENERGY, cardId: card.id, targetPokemonId: target.instanceId };
    }

    if (isPokemonSupertype(card.supertype) && !isBasicPokemon) {
      const isMega = subs.some(s => s.toLowerCase() === 'mega');
      if (isMega && !target.ex) return null;
      if (!card.evolvesFrom || target.name !== card.evolvesFrom) return null;
      if (target.turnsInPlay < 1) return null;
      if (target.evolvedThisTurn) return null;
      return { type: ActionType.EVOLVE_POKEMON, cardId: card.id, targetPokemonId: target.instanceId };
    }

    if (card.supertype === 'Trainer' && hasSubtype(card, 'Pokemon Tool')) {
      return { type: ActionType.PLAY_TOOL, cardId: card.id, targetPokemonId: target.instanceId };
    }

    return null;
  }

  private cardFromDrop(event: CdkDragDrop<unknown>): Card | null {
    if (event.previousContainer.id !== 'hand-zone') return null;
    const card = event.item.data as Card | undefined;
    return card?.id ? card : null;
  }

  private optimisticallyRemoveHandCard(cardId: string): void {
    let removed = false;
    this.myHand.update(hand => hand.filter(card => {
      if (!removed && card.id === cardId) {
        removed = true;
        return false;
      }
      return true;
    }));
  }

  private sameCardSequence(a: string[], b: string[]): boolean {
    return a.length === b.length && a.every((id, index) => id === b[index]);
  }

  onActivePokemonSelected(pokemon: InPlayPokemonDTO): void {
    const pending = this.pendingTargetAction();
    if (pending) {
      if (this.isEligibleTarget(pending, pokemon, true)) {
        if (pending.actionType === ActionType.ATTACH_ENERGY) {
          this.triggerEnergyAttachFlightFromTap(pending.card, pokemon.instanceId);
        } else if (pending.actionType === ActionType.EVOLVE_POKEMON) {
          this.stashEvolveFromTap(pending.card);
        }
        this.onAction({ type: pending.actionType, cardId: pending.card.id, targetPokemonId: pokemon.instanceId });
        if (pending.actionType === ActionType.EVOLVE_POKEMON && pending.card.subtypes?.includes('MEGA')) {
          this.notifyMegaEvolutionTurnEnd();
        }
      }
      this.pendingTargetAction.set(null);
      return;
    }
    this.selectedBenchIndex.set(-1);
    this.selectedActivePokemon.update((current) =>
      current?.instanceId === pokemon.instanceId ? null : pokemon
    );
  }

  onBenchSlotSelected(event: { pokemon: InPlayPokemonDTO; index: number }): void {
    const pending = this.pendingTargetAction();
    if (pending) {
      if (this.isEligibleTarget(pending, event.pokemon, false)) {
        if (pending.actionType === ActionType.ATTACH_ENERGY) {
          this.triggerEnergyAttachFlightFromTap(pending.card, event.pokemon.instanceId);
        } else if (pending.actionType === ActionType.EVOLVE_POKEMON) {
          this.stashEvolveFromTap(pending.card);
        }
        this.onAction({ type: pending.actionType, cardId: pending.card.id, targetPokemonId: event.pokemon.instanceId });
        if (pending.actionType === ActionType.EVOLVE_POKEMON && pending.card.subtypes?.includes('MEGA')) {
          this.notifyMegaEvolutionTurnEnd();
        }
      }
      this.pendingTargetAction.set(null);
      return;
    }
    this.selectedBenchIndex.set(event.index);
    this.selectedActivePokemon.set(null);
    if (this.amIAwaitingReplacement()) {
      this.onAction({ type: ActionType.REPLACE_ACTIVE_AFTER_KO, targetPokemonId: event.pokemon.instanceId });
    }
  }

  onActiveAttackDeclared(attackName: string): void {
    if (!this.activeAttacksEnabled() || this.firstTurnAttackBlocked() || this.isActionLocked()) return;
    this.selectedActivePokemon.set(null);
    this.onAction({ type: ActionType.DECLARE_ATTACK, attackName });
  }

  onOpponentBenchSlotSelected(event: { pokemon: InPlayPokemonDTO; index: number }): void {
    const pending = this.pendingOpponentTarget();
    if (!pending || !event.pokemon) return;
    this.onAction({ type: pending.actionType, cardId: pending.card.id, targetPokemonId: event.pokemon.instanceId });
    this.pendingOpponentTarget.set(null);
  }

  private isEligibleTarget(
    pending: { card: Card; actionType: ActionType },
    target: InPlayPokemonDTO,
    isActive: boolean
  ): boolean {
    switch (pending.actionType) {
      case ActionType.ATTACH_ENERGY: {
        if (this.gameState()?.energyAttachedThisTurn ?? false) return false;
        const profile = pending.card.energyProfile;
        if (!profile) return false;
        return canAttachEnergy(profile, target);
      }
      case ActionType.EVOLVE_POKEMON: {
        const isMega = (pending.card.subtypes ?? []).some(s => s.toLowerCase() === 'mega');
        if (isMega && !target.ex) return false;
        if (!pending.card.evolvesFrom) return false;
        return (
          target.name === pending.card.evolvesFrom &&
          target.turnsInPlay >= 1 &&
          !target.evolvedThisTurn
        );
      }
      case ActionType.PLAY_TOOL:
        return target.attachedTool == null;
      case ActionType.PLAY_ITEM:
      case ActionType.PLAY_SUPPORTER:
        return isEligibleItemTarget(pending.card, target, isActive);
      default:
        return false;
    }
  }

  private refreshHand(state: GameStateDTO): void {
    const uid = this.myUserId();
    if (uid === null) return;
    const board = state.player1.userId === uid ? state.player1 : state.player2;
    const cardIds = board.hand ?? [];
    if (cardIds.length === 0) {
      this.myHand.set([]);
      return;
    }
    // Fetch card details for each cardId in hand
    // Reuse existing cards to avoid redundant requests
    const existing = this.myHand();
    const existingIds = new Set(existing.map((c) => c.id));
    const missing = cardIds.filter((id) => !existingIds.has(id));
    if (missing.length === 0) {
      this.myHand.set(cardIds.map((id) => existing.find((c) => c.id === id)!));
      return;
    }
    // Fetch missing cards one by one (CardService.getCard fetches by id)
    const fetched: Card[] = [...existing];
    let pending = missing.length;
    missing.forEach((id) => {
      this.cardService.getCardById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (card) => {
          fetched.push(card);
          pending--;
          if (pending === 0) {
            this.myHand.set(cardIds.map((cid) => fetched.find((c) => c.id === cid)!).filter(Boolean));
          }
        },
        error: () => {
          pending--;
        },
      });
    });
  }

  // Injected after field declarations to avoid constructor ordering issues
  private readonly cardService = inject(CardService);
}
