import {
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
import { CardService } from '../../../shared/services/card.service';
import {
  ActionType,
  GameAction,
  GameActionResult,
  GameStateDTO,
  InPlayPokemonDTO,
  PlayerBoardDTO,
} from './game.models';
import { GameService } from './game.service';
import { WebSocketService } from './websocket.service';
import { PendingActionService, PendingScope } from '../services/pending-action.service';
import { OptimisticGameStore } from '../services/optimistic-game-store.service';
import { predictorFor } from '../services/optimistic-predictors';
import { CardDetailComponent } from '../../pokedex/cards/card-detail/card-detail.component';
import { ActionButtonsComponent } from '../action-buttons/action-buttons.component';
import { ArenaStageComponent } from '../components/arena-stage/arena-stage.component';
import { BenchZoneComponent } from '../bench-zone/bench-zone.component';
import { BetweenTurnsSummaryComponent } from '../components/between-turns-summary/between-turns-summary.component';
import { ChatToggleComponent } from '../components/chat-toggle/chat-toggle.component';
import { CoinFlipOverlayComponent } from '../components/coin-flip-overlay/coin-flip-overlay.component';
import { DeckDiscardComponent } from '../components/deck-discard/deck-discard.component';
import { GameOverModalComponent } from '../components/game-over-modal/game-over-modal.component';
import { HandCountComponent } from '../components/hand-count/hand-count.component';
import { HandZoneComponent } from '../hand-zone/hand-zone.component';
import { MulliganModalComponent } from '../components/mulligan-modal/mulligan-modal.component';
import { NotificationCenterComponent } from '../notification-center/notification-center.component';
import { PlayerFrameComponent } from '../components/player-frame/player-frame.component';
import { ActivePokemonComponent } from '../components/active-pokemon/active-pokemon.component';
import { PrizeStackComponent } from '../components/prize-stack/prize-stack.component';
import { SettingsMenuComponent } from '../components/settings-menu/settings-menu.component';
import { StadiumZoneComponent } from '../components/stadium-zone/stadium-zone.component';
import { requiredPromptFor, isEligibleItemTarget } from '../utils/game.utils';
import { canAttachEnergy } from '../utils/energy-attach.utils';

const ACTIVE_DROP_ID = 'active-drop';
const DEFAULT_MUSIC_VOLUME = 12;
const MAX_MUSIC_GAIN = 0.28;
const HAND_CARD_FALLBACK_WIDTH = 122;
const HAND_CARD_OVERLAP_PX = 20;
const CARD_FLIGHT_LAND_MS = 783;
const CARD_FLIGHT_TOTAL_MS = 960;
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
  startX: number;
  startY: number;
  deltaX: number;
  deltaY: number;
  midX: number;
  midY: number;
}

interface MatchIntroInfo {
  matchType: string;
  botDifficulty: string | null;
  deckName: string;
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
    ChatToggleComponent,
    CoinFlipOverlayComponent,
    DeckDiscardComponent,
    GameOverModalComponent,
    HandCountComponent,
    HandZoneComponent,
    MulliganModalComponent,
    NotificationCenterComponent,
    PlayerFrameComponent,
    ActivePokemonComponent,
    PrizeStackComponent,
    SettingsMenuComponent,
    StadiumZoneComponent,
  ],
  templateUrl: './game-board.component.html',
  styleUrl: './game-board.component.css',
  host: {
    '(click)': 'onBoardClick($event)',
  },
})
export class GameBoardComponent implements OnInit, OnDestroy {
  @ViewChild('myDeckAnchor', { read: ElementRef })
  private myDeckAnchor?: ElementRef<HTMLElement>;

  @ViewChild('myHandAnchor', { read: ElementRef })
  private myHandAnchor?: ElementRef<HTMLElement>;

  @ViewChild('myPrizesAnchor', { read: ElementRef })
  private myPrizesAnchor?: ElementRef<HTMLElement>;

  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly gameService = inject(GameService);
  private readonly wsService = inject(WebSocketService);
  private readonly authService = inject(AuthService);
  private readonly translate = inject(TranslateService);
  private readonly pendingAction = inject(PendingActionService);
  private readonly optimisticStore = inject(OptimisticGameStore);
  readonly isActionLocked = this.pendingAction.isLocked;
  readonly warnSlowNetwork = this.pendingAction.warnSlowNetwork;
  private readonly battleMusic = new Audio('/audio/battle-theme.m4a');
  private readonly buttonClickSound = new Audio('/audio/button-click.m4a');
  private readonly attackHitSound = new Audio('/audio/attack-hit.m4a');
  private readonly energyAttachSound = new Audio('/audio/energy-attach.m4a');
  private readonly prizeTakenSound = new Audio('/audio/prize-taken.m4a');
  private readonly evolutionSound = new Audio('/audio/evolution-level-up.mp3');
  private readonly victorySound = new Audio();

  gameId = 0;

  readonly gameState = this.wsService.state;
  readonly lastDamage = this.wsService.lastDamage;
  readonly lastAttackDeclared = this.wsService.lastAttackDeclared;

  readonly opponentLabel = this.translate.instant('GAME.BOARD.OPPONENT_LABEL');
  readonly youLabel = this.translate.instant('GAME.BOARD.YOU_LABEL');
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

  readonly isSetup = computed<boolean>(() => this.currentState() === 'SETUP');

  readonly iAmCoinFlipWinner = computed<boolean>(() => {
    const state = this.gameState();
    const uid = this.myUserId();
    return uid !== null && state?.coinFlipWinnerId === uid;
  });

  readonly showCoinFlip = signal(false);
  readonly coinFlipData = signal<{ result: 'HEADS' | 'TAILS'; winnerPlayerId: number } | null>(null);

  readonly showMulliganModal = signal(false);
  readonly mulliganPayload = signal<{ isOwn: boolean; count: number; extra: number } | null>(null);

  readonly showGameOver = signal(false);
  readonly gameOverPayload = signal<{ winnerId: number; reason: string } | null>(null);
  private victorySoundPlayed = false;
  readonly matchStarted = signal(false);
  readonly musicBlocked = signal(false);
  readonly musicEnabled = signal(localStorage.getItem('codemon_music_enabled') !== 'false');
  readonly musicVolume = signal(Number(localStorage.getItem('codemon_music_volume') ?? DEFAULT_MUSIC_VOLUME));
  readonly musicTrackId = signal<MusicTrackId>(validMusicTrackId(localStorage.getItem('codemon_music_track')));
  readonly currentMusicTrack = computed(() =>
    MUSIC_TRACKS.find((track) => track.id === this.musicTrackId()) ?? MUSIC_TRACKS[0]
  );
  readonly musicTrackName = computed(() => this.currentMusicTrack().name);
  readonly canChangeMusicTrack = computed(() => MUSIC_TRACKS.length > 1);
  readonly matchIntroInfo = signal<MatchIntroInfo>({
    matchType: 'PVE',
    botDifficulty: null,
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

  /** Hand cards are interactive during my own setup, or on my turn in the main/attack phase. */
  readonly handPlayable = computed<boolean>(() => {
    if (this.megaEvolutionEndedTurn()) return false;
    if (this.isSetup()) return !this.iConfirmedSetup();
    return this.isMyTurn() && (this.currentState() === 'MAIN_PHASE' || this.currentState() === 'ATTACK_PHASE');
  });

  readonly selectedActivePokemon = signal<InPlayPokemonDTO | null>(null);

  readonly showSettings = signal(false);
  readonly chatToggleTick = signal(0);

  readonly myDrawTrigger     = signal(0);
  readonly myShuffleTrigger  = signal(0);
  readonly oppDrawTrigger    = signal(0);
  readonly oppShuffleTrigger = signal(0);
  readonly myDrawFlights = signal<DrawFlight[]>([]);
  readonly myPrizeFlights = signal<DrawFlight[]>([]);
  readonly prizeCardIds = signal<Set<string>>(new Set());

  static readonly TURN_LIMIT_SECONDS = 90;
  readonly turnSecondsLeft = signal<number>(GameBoardComponent.TURN_LIMIT_SECONDS);
  private _timerHandle: ReturnType<typeof setInterval> | null = null;
  private _drawFlightHandles: ReturnType<typeof setTimeout>[] = [];
  private _drawFlightId = 0;
  private _nextAddFromPrize = false;
  private _lastHandSyncKey = '';
  private _lastHandIds: string[] = [];
  private _initialHandAnimationDone = false;
  private _pendingInitialHandIds: string[] | null = null;
  private _lastAutoConfirmedDrawKey: string | null = null;
  readonly actionError = signal<string | null>(null);
  readonly actionFeedback = signal<string | null>(null);
  /** Transient combat banner (e.g. "Vine Whip · ×2 weakness"). Cleared after 2.2s. */
  readonly combatBanner = signal<string | null>(null);
  readonly megaEvolutionEndedTurn = signal(false);
  readonly selectedBenchIndex = signal<number>(-1);

  /** Source of truth comes from the engine (ctx.isFirstTurnAttackBlocked), not from
   *  the turn number — only the player who goes first is blocked on their first turn. */
  readonly firstTurnAttackBlocked = computed<boolean>(
    () => (this.gameState()?.firstTurnAttackBlocked ?? false) && this.isMyTurn()
  );

  readonly prizesArray = computed<null[]>(() =>
    Array(this.myBoard()?.prizesCount ?? 0).fill(null)
  );

  readonly opponentHandArray = computed<null[]>(() =>
    Array(this.opponentBoard()?.handCount ?? 0).fill(null)
  );

  readonly myHand = signal<Card[]>([]);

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

  readonly activeDropId = ACTIVE_DROP_ID;

  readonly zoomCardId = signal<string | null>(null);

  onSettingsGear(): void { this.showSettings.set(true); }
  onSettingsClose(): void { this.showSettings.set(false); }
  onSettingsConcede(): void { this.onAction({ type: ActionType.CONCEDE }); }
  onSettingsToggleChat(): void { this.chatToggleTick.update(n => n + 1); }
  onSettingsExit(): void { this.router.navigate(['/launcher/play']); }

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
    this.playPendingInitialHandAnimation();
    if (!this.musicEnabled()) return;
    this.playBattleMusic();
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

  onZoomCard(cardId: string): void {
    this.zoomCardId.set(cardId);
  }

  closeZoom(): void {
    this.zoomCardId.set(null);
  }

  constructor() {
    // Turn countdown timer: restart whenever turnStartedAt changes.
    effect(() => {
      const startedAt = this.gameState()?.turnStartedAt ?? null;
      this._resetTimer(startedAt);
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
    // Navigate away only if game finished without a GAME_OVER event (e.g. reconnect to finished game)
    effect(() => {
      if (this.gameFinished() && !this.gameOverPayload()) {
        this.router.navigate(['/launcher/play']);
      }
    });
    // Surface combat feedback: attack announcement + damage modifiers as a transient banner.
    effect(() => {
      const declared = this.lastAttackDeclared();
      if (!declared) return;
      this.combatBanner.set(declared.attackName);
      setTimeout(() => this.combatBanner.set(null), 2200);
    });
    effect(() => {
      const hit = this.lastDamage();
      if (!hit) return;
      if (hit.finalDamage > 0) this.playAttackHitSound();
      const tags: string[] = [];
      if (hit.weaknessApplied)  tags.push(this.translate.instant('GAME.BOARD.WEAKNESS_X2'));
      if (hit.resistanceApplied) tags.push(this.translate.instant('GAME.BOARD.RESISTANCE_MINUS_20'));
      if (hit.direct) tags.push(this.translate.instant('GAME.BOARD.DIRECT_DAMAGE'));
      if (tags.length === 0 && hit.finalDamage === 0) tags.push(this.translate.instant('GAME.BOARD.NO_DAMAGE'));
      if (tags.length === 0) return;
      this.combatBanner.set(this.translate.instant('GAME.BOARD.COMBAT_BANNER', { damage: hit.finalDamage, tags: tags.join(' · ') }));
      setTimeout(() => this.combatBanner.set(null), 2200);
    });

    effect(() => {
      const event = this.wsService.lastEvent();
      if (!event) return;
      const p = event.payload;

      if (event.eventType === 'ENERGY_ATTACHED') {
        this.playEnergyAttachSound();
      }

      if (event.eventType === 'POKEMON_EVOLVED') {
        this.playEvolutionSound();
      }

      if (event.eventType === 'PRIZE_TAKEN' && p['playerId'] === this.myUserId()) {
        this.playPrizeTakenSound();
      }

      if (event.eventType === 'COIN_FLIP' && p['context'] === 'FIRST_TURN') {
        this.coinFlipData.set({
          result: p['result'] as 'HEADS' | 'TAILS',
          winnerPlayerId: p['winnerPlayerId'] as number,
        });
        this.showCoinFlip.set(true);
      }

      if (event.eventType === 'MULLIGAN') {
        const isOwn = (p['playerId'] as number) === this.myUserId();
        this.mulliganPayload.set({
          isOwn,
          count: (p['mulliganCount'] as number) ?? 1,
          extra: (p['extraCardsDrawn'] as number) ?? 0,
        });
        this.showMulliganModal.set(true);
      }

      if (event.eventType === 'GAME_OVER') {
        const winnerId = p['winnerId'] as number;
        this.gameOverPayload.set({
          winnerId,
          reason: p['reason'] as string,
        });
        this.showGameOver.set(true);
        if (!this.victorySoundPlayed && winnerId === this.myUserId()) {
          this.victorySoundPlayed = true;
          this.playVictorySound();
        }
      }

      if (event.eventType === 'CARD_DRAWN') {
        const playerId = p['playerId'] as number | undefined;
        if (playerId === this.myUserId()) {
          this.myDrawTrigger.update(n => n + 1);
        } else if (playerId != null) {
          this.oppDrawTrigger.update(n => n + 1);
        }
      }

      if (event.eventType === 'MULLIGAN') {
        const isOwn = (p['playerId'] as number) === this.myUserId();
        if (isOwn) {
          this.myShuffleTrigger.update(n => n + 1);
        } else {
          this.oppShuffleTrigger.update(n => n + 1);
        }
      }
    });

    effect(() => {
      if (!this.isMyTurn()) this.megaEvolutionEndedTurn.set(false);
    });
  }

  ngOnInit(): void {
    this.gameId = Number(this.route.snapshot.paramMap.get('id'));
    if (!this.gameId) {
      this.router.navigate(['/launcher/play']);
      return;
    }

    this.loadMatchIntroInfo();

    this.authService.getMe().subscribe((user) => {
      this.myUserId.set(user.id);
    });

    // Frente A — el bootstrap del state se hace dentro de wsService.connect()
    // (onConnect dispara un único getState post-suscripción). Antes había dos
    // llamadas paralelas redundantes; ahora una sola.
    this.wsService.connect(this.gameId);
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
    this._drawFlightHandles.forEach((handle) => clearTimeout(handle));
    this._drawFlightHandles = [];
  }

  private loadMatchIntroInfo(): void {
    const raw = sessionStorage.getItem(`codemon_game_intro_${this.gameId}`);
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as Partial<MatchIntroInfo>;
      this.matchIntroInfo.set({
        matchType: parsed.matchType ?? 'PVE',
        botDifficulty: parsed.botDifficulty ?? null,
        deckName: parsed.deckName ?? '',
      });
    } catch {
      sessionStorage.removeItem(`codemon_game_intro_${this.gameId}`);
    }
  }

  private syncHandFromState(state: GameStateDTO, uid: number): void {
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

    // Repartida inicial (7 cartas en SETUP): vaciar mano y animar carta por carta.
    if (isInitialSetupHand) {
      if (!this.matchStarted()) {
        this._pendingInitialHandIds = cardIds.slice(0, Math.min(cardIds.length, 7));
        untracked(() => this.myHand.set([]));
        return;
      }

      this._initialHandAnimationDone = true;
      const count = Math.min(cardIds.length, 7);
      let baseHandCount = 0;
      untracked(() => {
        this.myHand.set([]);
        baseHandCount = this.myHand().length;
        this.animateCardsIntoHand(cardIds.slice(0, count), 220);
      });
      this.triggerMyDrawSequence(count, 220, baseHandCount);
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
        this.animateCardsIntoHand(addedCardIds, 180, fromPrize);
      });
      if (fromPrize) {
        this.triggerMyPrizeSequence(addedCardIds.length, 180, baseHandCount);
      } else {
        this.triggerMyDrawSequence(addedCardIds.length, 180, baseHandCount);
      }
      return;
    }

    // Sin cartas nuevas (se jugó una carta, se adjuntó energía, etc.): refresh inmediato.
    this._nextAddFromPrize = false;
    untracked(() => this.refreshHand(state));
  }

  private playPendingInitialHandAnimation(): void {
    const pending = this._pendingInitialHandIds;
    if (!pending || pending.length === 0 || this._initialHandAnimationDone) return;

    this._pendingInitialHandIds = null;
    this._initialHandAnimationDone = true;
    let baseHandCount = 0;
    untracked(() => {
      this.myHand.set([]);
      baseHandCount = this.myHand().length;
      this.animateCardsIntoHand(pending, 220);
    });
    this.triggerMyDrawSequence(pending.length, 220, baseHandCount);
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
   * vuelo de robo: cada carta aparece exactamente cuando su flight "aterriza" (87 % de
   * 900 ms = 783 ms desde el inicio de ese vuelo individual).
   * `fromPrize = true` inserta al inicio del array y marca la carta para animación izquierda.
   */
  private animateCardsIntoHand(newCardIds: string[], stepMs: number, fromPrize = false): void {
    const existingMap = new Map(this.myHand().map(c => [c.id, c]));
    const toFetch = newCardIds.filter(id => !existingMap.has(id));

    const schedule = (cardMap: Map<string, Card>): void => {
      newCardIds.forEach((id, i) => {
        const card = cardMap.get(id);
        if (!card) return;
        const delay = i * stepMs + CARD_FLIGHT_LAND_MS;
        const handle = setTimeout(() => {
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
      this.cardService.getCardById(id).subscribe({
        next: card => { fetched.set(id, card); if (--pending === 0) schedule(fetched); },
        error: ()   => {                         if (--pending === 0) schedule(fetched); },
      });
    });
  }

  private triggerMyDrawSequence(count: number, stepMs = 170, baseHandCount = this.myHand().length): void {
    for (let i = 0; i < count; i++) {
      this.triggerMyDrawFlight(i * stepMs, baseHandCount, i);
    }
  }

  private triggerMyDrawFlight(delayMs = 0, baseHandCount = this.myHand().length, sequenceIndex = 0): void {
    if (delayMs > 0) {
      const handle = setTimeout(() => {
        this._drawFlightHandles = this._drawFlightHandles.filter((h) => h !== handle);
        this.triggerMyDrawFlight(0, baseHandCount, sequenceIndex);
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
    const endY = handRect.top + handRect.height * 0.76;
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const id = ++this._drawFlightId;

    this.myDrawFlights.update((flights) => [
      ...flights,
      {
        id,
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

  private triggerMyPrizeSequence(count: number, stepMs = 170, baseHandCount = this.myHand().length): void {
    for (let i = 0; i < count; i++) {
      this.triggerMyPrizeFlight(i * stepMs, baseHandCount, i);
    }
  }

  private triggerMyPrizeFlight(delayMs = 0, baseHandCount = this.myHand().length, sequenceIndex = 0): void {
    if (delayMs > 0) {
      const handle = setTimeout(() => {
        this._drawFlightHandles = this._drawFlightHandles.filter(h => h !== handle);
        this.triggerMyPrizeFlight(0, baseHandCount, sequenceIndex);
      }, delayMs);
      this._drawFlightHandles.push(handle);
      return;
    }

    const prizeEl = this.myPrizesAnchor?.nativeElement;
    const handEl = this.myHandAnchor?.nativeElement;
    if (!prizeEl || !handEl) return;

    const prizeRect = prizeEl.getBoundingClientRect();
    const handRect = handEl.getBoundingClientRect();

    const startX = prizeRect.left + prizeRect.width * 0.5;
    const startY = prizeRect.top + prizeRect.height * 0.45;
    const endX = this.handInsertionX(handRect, baseHandCount, sequenceIndex, 'left');
    const endY = handRect.top + handRect.height * 0.76;
    const deltaX = endX - startX;
    const deltaY = endY - startY;
    const id = ++this._drawFlightId;

    this.myPrizeFlights.update(flights => [
      ...flights,
      { id, startX, startY, deltaX, deltaY, midX: deltaX * 0.48, midY: deltaY * 0.44 - 90 },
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

  private _resetTimer(turnStartedAt: string | null): void {
    if (this._timerHandle !== null) {
      clearInterval(this._timerHandle);
      this._timerHandle = null;
    }
    if (!turnStartedAt) {
      this.turnSecondsLeft.set(GameBoardComponent.TURN_LIMIT_SECONDS);
      return;
    }
    const startMs = new Date(turnStartedAt).getTime();
    const tick = (): void => {
      const elapsed = Math.floor((Date.now() - startMs) / 1000);
      const left = Math.max(0, GameBoardComponent.TURN_LIMIT_SECONDS - elapsed);
      this.turnSecondsLeft.set(left);
    };
    tick();
    this._timerHandle = setInterval(tick, 1000);
  }

  private autoConfirmDrawIfNeeded(state: GameStateDTO): void {
    const uid = this.myUserId();
    if (uid === null || state.currentStateName !== 'DRAW_PHASE' || state.currentTurnPlayerId !== uid) return;

    const key = `${state.turnNumber}:${uid}`;
    if (this._lastAutoConfirmedDrawKey === key) return;

    this._lastAutoConfirmedDrawKey = key;
    this.onAction({ type: ActionType.CONFIRM_DRAW });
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

    // Frente A — el state se actualiza vía STATE_SYNC por WebSocket después de cada
    // acción procesada por el BE. Ya no hace falta refrescar con HTTP getState.
    this.gameService.processAction(this.gameId, wired).subscribe({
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
          this.pendingAction.resolve(txId);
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

  private notifyMegaEvolutionTurnEnd(): void {
    this.megaEvolutionEndedTurn.set(true);
    this.combatBanner.set(this.translate.instant('GAME.NOTIFICATION.MEGA_EVOLUTION'));
    setTimeout(() => this.combatBanner.set(null), 3000);
  }

  onCoinFlipDismissed(): void {
    this.showCoinFlip.set(false);
  }

  onTakePrize(): void {
    this._nextAddFromPrize = true;
    this.onAction({ type: ActionType.TAKE_PRIZE });
  }

  onMulliganDismissed(): void {
    this.showMulliganModal.set(false);
  }

  onHandAction(action: GameAction): void {
    this.onAction(action);
  }

  onActiveCardDropped(event: CdkDragDrop<unknown>): void {
    const card = this.cardFromDrop(event);
    if (!card) return;
    const action = this.resolveDropAction(card, 'active', this.myBoard()?.active ?? null);
    if (action) {
      this.showActionFeedback(this.translate.instant('GAME.BOARD.APPLYING_ACTION'));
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
      this.onAction(action);
    } else {
      this.showActionFeedback(this.translate.instant('GAME.BOARD.CANNOT_PLAY_THERE'));
    }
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
      this.onAction(action);
      return;
    }

    const needsTarget = [ActionType.ATTACH_ENERGY, ActionType.EVOLVE_POKEMON, ActionType.PLAY_TOOL]
      .includes(action.type);
    if (needsTarget) {
      this.pendingTargetAction.set({ card, actionType: action.type });
      return;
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
      const sub = card.subtypes ?? [];
      let type = ActionType.PLAY_ITEM;
      if (sub.includes('Supporter')) type = ActionType.PLAY_SUPPORTER;
      else if (sub.includes('Stadium')) type = ActionType.PLAY_STADIUM;
      else if (sub.includes('Pokémon Tool')) type = ActionType.PLAY_TOOL;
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

    if (card.supertype === 'Trainer' && subs.includes('Pokémon Tool')) {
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
        this.onAction({ type: pending.actionType, cardId: pending.card.id, targetPokemonId: pokemon.instanceId });
        if (pending.actionType === ActionType.EVOLVE_POKEMON && pending.card.subtypes?.includes('MEGA')) {
          this.notifyMegaEvolutionTurnEnd();
        }
      }
      this.pendingTargetAction.set(null);
      return;
    }
    this.selectedActivePokemon.set(pokemon);
  }

  onBenchSlotSelected(event: { pokemon: InPlayPokemonDTO; index: number }): void {
    const pending = this.pendingTargetAction();
    if (pending) {
      if (this.isEligibleTarget(pending, event.pokemon, false)) {
        this.onAction({ type: pending.actionType, cardId: pending.card.id, targetPokemonId: event.pokemon.instanceId });
        if (pending.actionType === ActionType.EVOLVE_POKEMON && pending.card.subtypes?.includes('MEGA')) {
          this.notifyMegaEvolutionTurnEnd();
        }
      }
      this.pendingTargetAction.set(null);
      return;
    }
    this.selectedBenchIndex.set(event.index);
    if (this.amIAwaitingReplacement()) {
      this.onAction({ type: ActionType.REPLACE_ACTIVE_AFTER_KO, targetPokemonId: event.pokemon.instanceId });
    } else {
      this.selectedActivePokemon.set(event.pokemon);
    }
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
      this.cardService.getCardById(id).subscribe({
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
