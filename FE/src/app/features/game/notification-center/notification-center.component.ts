import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { WebSocketService } from '../game-board/websocket.service';
import { EventSequencerService } from '../services/event-sequencer.service';
import { GameEvent } from '../game-board/game.models';

interface Toast {
  id: number;
  message: string;
  type: 'ko' | 'prize' | 'status' | 'turn' | 'info';
  lane: 'battle' | 'action' | 'turn';
  offsetPx: number;
}

interface QueuedToast {
  message: string;
  type: Toast['type'];
  lane: Toast['lane'];
  notBefore: number;
  afterCombatDelayMs?: number;
  playTurnSound?: boolean;
}

const CONDITION_LABELS: Record<string, string> = {
  POISONED: 'Poisoned',
  BURNED: 'Burned',
  PARALYZED: 'Paralyzed',
  ASLEEP: 'Asleep',
  CONFUSED: 'Confused',
};

// ATTACK_DECLARED and DAMAGE_DEALT are intentionally NOT in this set:
// the `combatBanner` already presents the attack name + damage tags inline,
// and the EventSequencer guarantees those banners are shown serially. Adding a
// toast on top would duplicate the same information in two surfaces.
const TOAST_EVENTS = new Set([
  'POKEMON_KO',
  'POKEMON_PLAYED',
  'ENERGY_ATTACHED',
  'TRAINER_PLAYED',
  'ABILITY_USED',
  'RETREAT',
  'ACTIVE_REPLACED',
  'PRIZE_AVAILABLE',
  'PRIZE_TAKEN',
  'ENERGY_DISCARDED',
  'STATUS_APPLIED',
  'STATUS_BLOCKED',
  'STATUS_REMOVED',
  'BETWEEN_TURNS_DAMAGE',
  'MULLIGAN',
  'TURN_START',
  // Connection / timeout signals — emitted by GameEngine handleDisconnection/
  // handleReconnection and forceEndTurnOnTimeout.
  'PLAYER_DISCONNECTED',
  'PLAYER_RECONNECTED',
  'TURN_DEADLINE_EXPIRED',
  'TURN_TIMEOUT',
  'CARD_SEARCHED',
]);

let toastCounter = 0;
const TURN_NOTIFICATION_DELAY_MS = 650;
const MESSAGE_GAP_MS = 1450;
const TURN_AFTER_COMBAT_GAP_MS = 2200;
const OPPONENT_ACTION_AFTER_COMBAT_GAP_MS = 1700;
const ATTACK_FALLBACK_DELAY_MS = 900;
const TOAST_LIFETIME_MS = 9000;
const TOAST_STACK_GAP_PX = 58;

@Component({
  selector: 'app-notification-center',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="notification-center" aria-live="polite" aria-atomic="false">
      <div class="notification-lane notification-lane--battle">
        @if (attackMessage()) {
          <button
            type="button"
            class="toast toast--attack"
            (click)="dismissAttack.emit()"
            [attr.aria-label]="dismissLabel()">
            <span class="toast__marker" aria-hidden="true">⚔</span>
            <span class="toast__message">{{ attackMessage() }}</span>
            <span class="toast__close" aria-hidden="true">×</span>
          </button>
        }
        @for (toast of battleToasts(); track toast.id) {
          <button type="button" class="toast toast--{{ toast.type }}" (click)="dismiss(toast.id)" [attr.aria-label]="dismissLabel()">
            <span class="toast__marker" aria-hidden="true">⚔</span>
            <span class="toast__message">{{ toast.message }}</span>
            <span class="toast__close" aria-hidden="true">×</span>
          </button>
        }
      </div>

      <div class="notification-left-hub">
        <div class="notification-lane notification-lane--turn">
          @for (toast of turnToasts(); track toast.id) {
            <button type="button" class="toast toast--{{ toast.type }}" (click)="dismiss(toast.id)" [attr.aria-label]="dismissLabel()">
              <span class="toast__marker" aria-hidden="true">↻</span>
              <span class="toast__message">{{ toast.message }}</span>
              <span class="toast__close" aria-hidden="true">×</span>
            </button>
          }
        </div>

        <div class="notification-lane notification-lane--events">
          @if (errorMessage()) {
            <button type="button" class="toast toast--ko" (click)="dismissError.emit()" [attr.aria-label]="dismissLabel()">
              <span class="toast__marker" aria-hidden="true">!</span>
              <span class="toast__message">{{ errorMessage() }}</span>
              <span class="toast__close" aria-hidden="true">×</span>
            </button>
          }
          @if (feedbackMessage()) {
            <button type="button" class="toast toast--prize" (click)="dismissFeedback.emit()" [attr.aria-label]="dismissLabel()">
              <span class="toast__marker" aria-hidden="true">✓</span>
              <span class="toast__message">{{ feedbackMessage() }}</span>
              <span class="toast__close" aria-hidden="true">×</span>
            </button>
          }
          @for (toast of actionToasts(); track toast.id) {
            <button type="button" class="toast toast--{{ toast.type }}" (click)="dismiss(toast.id)" [attr.aria-label]="dismissLabel()">
              <span class="toast__marker" aria-hidden="true">•</span>
              <span class="toast__message">{{ toast.message }}</span>
              <span class="toast__close" aria-hidden="true">×</span>
            </button>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .notification-center {
      position: fixed;
      inset: 0;
      z-index: var(--z-toasts, 50);
      pointer-events: none;
    }
    .notification-lane {
      position: fixed;
      display: flex;
      flex-direction: column;
      gap: .5rem;
      width: var(--message-lane-width, 260px);
      pointer-events: none;
    }
    .notification-lane--battle {
      right: var(--message-lane-right, 20rem);
      top: calc(50% + 4.25rem);
      align-items: stretch;
    }
    .notification-left-hub {
      position: fixed;
      top: calc(50% - 8.5rem);
      left: 1rem;
      display: grid;
      grid-template-columns: repeat(2, var(--message-lane-width, 260px));
      gap: .65rem;
      align-items: start;
      pointer-events: none;
    }
    .notification-left-hub .notification-lane {
      position: static;
    }
    .toast {
      --toast-accent: var(--gold, #c9a227);
      --toast-tint: rgba(201, 162, 39, .16);
      position: relative;
      display: grid;
      grid-template-columns: 1.15rem minmax(0, 1fr) 1rem;
      align-items: center;
      gap: .55rem;
      width: 100%;
      max-width: calc(100vw - 2rem);
      height: 3.25rem;
      padding: .65rem .85rem;
      border: 1px solid color-mix(in srgb, var(--toast-accent) 55%, #111827);
      border-left-width: 3px;
      border-radius: 8px;
      background:
        linear-gradient(var(--toast-tint), var(--toast-tint)),
        rgba(8, 13, 28, .94);
      color: color-mix(in srgb, var(--toast-accent) 76%, white);
      font-family: var(--font-family-base);
      font-weight: 400;
      font-size: .8rem;
      line-height: 1.35;
      text-align: left;
      box-shadow: 0 12px 28px rgba(0,0,0,.5);
      backdrop-filter: blur(10px);
      animation: slideInRight var(--game-modal-duration, 180ms) ease-out;
      pointer-events: auto;
      cursor: pointer;
      appearance: none;
      transition: border-color 140ms ease, background 140ms ease, transform 140ms ease;
    }
    .notification-left-hub .toast { animation-name: slideInLeft; }
    .toast:hover {
      border-color: var(--toast-accent);
      background:
        linear-gradient(color-mix(in srgb, var(--toast-accent) 22%, transparent), color-mix(in srgb, var(--toast-accent) 22%, transparent)),
        rgba(8, 13, 28, .98);
    }
    .toast:active { transform: scale(.985); }
    .toast:focus-visible { outline: 2px solid var(--toast-accent); outline-offset: 2px; }
    .toast__marker { color: color-mix(in srgb, var(--toast-accent) 82%, white); font-size: .95rem; font-weight: 700; text-align: center; }
    .toast__message { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .toast__close { color: color-mix(in srgb, var(--toast-accent) 70%, #fff); font-size: 1.05rem; opacity: .7; text-align: right; }
    .toast--attack {
      --toast-accent: #93c5fd;
      --toast-tint: rgba(37, 99, 235, .32);
      border-width: 2px;
      border-left-width: 4px;
      box-shadow: 0 14px 34px rgba(0,0,0,.68), 0 0 22px rgba(59,130,246,.34);
      font-weight: 600;
    }
    .toast--ko { --toast-accent: #fb7185; --toast-tint: rgba(244, 63, 94, .17); }
    .toast--prize { --toast-accent: #facc15; --toast-tint: rgba(201, 162, 39, .18); }
    .toast--status { --toast-accent: #c4b5fd; --toast-tint: rgba(167, 139, 250, .18); }
    .toast--turn { --toast-accent: #fde047; --toast-tint: rgba(201, 162, 39, .18); }
    .toast--info { --toast-accent: #cbd5e1; --toast-tint: rgba(100, 116, 139, .18); }
    @keyframes slideInRight {
      from { transform: translateX(24px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideInLeft {
      from { transform: translateX(-24px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @media (max-width: 1100px) {
      .notification-left-hub { grid-template-columns: repeat(2, clamp(175px, 20vw, 220px)); }
    }
    @media (max-width: 700px) {
      .notification-left-hub {
        top: max(3.5rem, calc(env(safe-area-inset-top) + 3.5rem));
        left: .75rem;
        right: .75rem;
        grid-template-columns: 1fr 1fr;
      }
      .notification-lane { width: auto; }
      .notification-lane--battle {
        top: auto;
        right: .75rem;
        bottom: calc(var(--hand-zone-h, 112px) + 4.75rem + env(safe-area-inset-bottom));
        width: min(280px, calc(100vw - 1.5rem));
      }
      .toast { height: 3rem; padding: .55rem .65rem; font-size: .7rem; }
    }
    @media (prefers-reduced-motion: reduce) {
      .toast { animation-duration: 1ms; }
    }
  `],
  host: { class: 'block' },
})
export class NotificationCenterComponent implements OnDestroy {
  private readonly ws = inject(WebSocketService);
  private readonly sequencer = inject(EventSequencerService);
  private readonly translate = inject(TranslateService);
  private readonly turnSound = new Audio('/audio/turn-notification.m4a');

  readonly myUserId = input<number | null>(null);
  readonly myPlayerName = input<string>('');
  readonly opponentPlayerName = input<string>('');
  readonly attackMessage = input<string | null>(null);
  readonly errorMessage = input<string | null>(null);
  readonly feedbackMessage = input<string | null>(null);
  readonly dismissAttack = output<void>();
  readonly dismissError = output<void>();
  readonly dismissFeedback = output<void>();

  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = computed(() => this._toasts());
  readonly battleToasts = computed(() => this._toasts().filter((toast) => toast.lane === 'battle'));
  readonly actionToasts = computed(() => this._toasts().filter((toast) => toast.lane === 'action'));
  readonly turnToasts = computed(() => this._toasts().filter((toast) => toast.lane === 'turn'));
  readonly dismissLabel = computed(() => this.translate.instant('GAME.NOTIFICATION.DISMISS'));

  private readonly timers: ReturnType<typeof setTimeout>[] = [];
  private queueTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly toastQueue: QueuedToast[] = [];
  private readonly eventsAwaitingPlayerName: GameEvent[] = [];
  private processedEventCount = 0;
  private lastToastAt = 0;
  private lastCombatToastAt = 0;
  private pendingAttack: { attackerId: string; defenderId: string; attackName: string } | null = null;
  private pendingAttackTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    // Consume from the EventSequencer (post-dispatch stream), not raw ws.events(),
    // so toasts surface in the same global order as banners/overlays/animations.
    effect(() => {
      const events = this.sequencer.sequencedEvents();
      if (this.processedEventCount > events.length) {
        this.processedEventCount = 0;
      }

      const pendingEvents = events.slice(this.processedEventCount);
      this.processedEventCount = events.length;
      for (const event of pendingEvents) {
        this.handleToastEvent(event);
      }
    });

    effect(() => {
      this.myPlayerName();
      this.opponentPlayerName();
      if (this.eventsAwaitingPlayerName.length === 0) return;

      const ready = this.eventsAwaitingPlayerName.filter((event) => this.hasPlayerNameFor(event));
      if (ready.length === 0) return;
      for (const event of ready) {
        const index = this.eventsAwaitingPlayerName.indexOf(event);
        if (index >= 0) this.eventsAwaitingPlayerName.splice(index, 1);
        this.enqueue(event);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.pendingAttackTimer) clearTimeout(this.pendingAttackTimer);
    if (this.queueTimer) clearTimeout(this.queueTimer);
    this.timers.forEach(clearTimeout);
  }

  dismiss(toastId: number): void {
    this._toasts.update((toasts) => toasts.filter((toast) => toast.id !== toastId));
  }

  private handleToastEvent(event: GameEvent): void {
    if (!TOAST_EVENTS.has(event.eventType)) return;
    // MULLIGAN for own player is handled by the game-board modal — skip it here
    if (event.eventType === 'MULLIGAN' && event.payload['playerId'] === this.myUserId()) return;
    if (!this.hasPlayerNameFor(event)) {
      this.eventsAwaitingPlayerName.push(event);
      return;
    }
    this.enqueue(event);
  }

  private hasPlayerNameFor(event: GameEvent): boolean {
    const eventsWithNamedActor = new Set([
      'POKEMON_PLAYED',
      'ENERGY_ATTACHED',
      'TRAINER_PLAYED',
      'ABILITY_USED',
      'RETREAT',
      'ACTIVE_REPLACED',
    ]);
    if (!eventsWithNamedActor.has(event.eventType)) return true;
    const isMe = Number(event.payload['playerId']) === this.myUserId();
    return (isMe ? this.myPlayerName() : this.opponentPlayerName()).trim().length > 0;
  }

  private enqueue(event: GameEvent): void {
    const now = Date.now();
    const isTurnStart = event.eventType === 'TURN_START';
    const isOpponentAction = this.isOpponentAction(event);
    this.enqueueMessage(this.messageFor(event), this.typeFor(event.eventType), {
      lane: this.laneFor(event.eventType),
      notBefore: isTurnStart ? now + TURN_NOTIFICATION_DELAY_MS : now,
      afterCombatDelayMs: isTurnStart
        ? TURN_AFTER_COMBAT_GAP_MS
        : isOpponentAction
          ? OPPONENT_ACTION_AFTER_COMBAT_GAP_MS
          : undefined,
      playTurnSound: isTurnStart,
    });
  }

  private enqueueMessage(
    message: string,
    type: Toast['type'],
    options?: Partial<QueuedToast>
  ): void {
    this.toastQueue.push({
      message,
      type,
      lane: options?.lane ?? 'action',
      notBefore: options?.notBefore ?? Date.now(),
      afterCombatDelayMs: options?.afterCombatDelayMs,
      playTurnSound: options?.playTurnSound,
    });
    this.scheduleNextToast();
  }

  private scheduleNextToast(): void {
    if (this.queueTimer || this.toastQueue.length === 0) return;
    const next = this.toastQueue[0];
    const now = Date.now();
    const dueAt = Math.max(
      next.notBefore,
      this.lastToastAt + MESSAGE_GAP_MS,
      next.afterCombatDelayMs ? this.lastCombatToastAt + next.afterCombatDelayMs : 0
    );
    const waitMs = Math.max(0, dueAt - now);

    this.queueTimer = setTimeout(() => {
      this.queueTimer = null;
      const item = this.toastQueue.shift();
      if (!item) {
        this.scheduleNextToast();
        return;
      }

      this.pushMessage(item.message, item.type, item.lane);
      if (item.playTurnSound) this.playTurnSound();
      this.scheduleNextToast();
    }, waitMs);
    this.timers.push(this.queueTimer);
  }

  private pushMessage(message: string, type: Toast['type'], lane: Toast['lane']): void {
    const now = Date.now();
    this.lastToastAt = now;
    if (lane === 'battle') {
      this.lastCombatToastAt = now;
    }
    const toast: Toast = {
      id: ++toastCounter,
      message,
      type,
      lane,
      offsetPx: this.toasts().filter((item) => item.lane === lane).length * TOAST_STACK_GAP_PX,
    };
    this._toasts.update((t) => [...t, toast]);
    const timer = setTimeout(() => {
      this._toasts.update((t) => t.filter((x) => x.id !== toast.id));
    }, TOAST_LIFETIME_MS);
    this.timers.push(timer);
  }

  private playTurnSound(): void {
    this.turnSound.currentTime = 0;
    this.turnSound.volume = 0.42;
    this.turnSound.play().catch(() => {
      // Browsers may still block this if the match was entered with audio disabled.
    });
  }

  private messageFor(event: GameEvent): string {
    const p = event.payload;
    switch (event.eventType) {
      case 'POKEMON_KO':
        return this.translate.instant('GAME.NOTIFICATION.KNOCKED_OUT');
      case 'POKEMON_PLAYED':
        return this.translate.instant('GAME.NOTIFICATION.PLAYED_BENCH', { label: this.playerLabel(p['playerId']) });
      case 'ENERGY_ATTACHED':
        return this.translate.instant('GAME.NOTIFICATION.ATTACHED_ENERGY', { label: this.playerLabel(p['playerId']) });
      case 'TRAINER_PLAYED':
        return this.translate.instant('GAME.NOTIFICATION.PLAYED_TYPE', { label: this.playerLabel(p['playerId']), type: String(p['trainerType'] ?? 'Trainer').toLowerCase() });
      case 'ABILITY_USED':
        return this.translate.instant('GAME.NOTIFICATION.USED_ABILITY', { label: this.playerLabel(p['playerId']), ability: String(p['abilityName'] ?? this.translate.instant('GAME.NOTIFICATION.AN_ABILITY')) });
      case 'RETREAT':
        return this.translate.instant('GAME.NOTIFICATION.RETREATED', { label: this.playerLabel(p['playerId']) });
      case 'ACTIVE_REPLACED':
        return this.translate.instant('GAME.NOTIFICATION.PROMOTED', { label: this.playerLabel(p['playerId']) });
      case 'DAMAGE_DEALT':
        return this.damageMessage(event);
      case 'PRIZE_AVAILABLE':
        return p['playerId'] === this.myUserId()
          ? this.translate.instant('GAME.NOTIFICATION.TAKE_PRIZE')
          : this.translate.instant('GAME.NOTIFICATION.OPPONENT_TAKE_PRIZE');
      case 'PRIZE_TAKEN':
        return this.translate.instant('GAME.NOTIFICATION.PRIZE_TAKEN');
      case 'ENERGY_DISCARDED': {
        const pokemonName = this.pokemonName(String(p['pokemonInstanceId'] ?? ''));
        const count = Array.isArray(p['cardIds']) ? p['cardIds'].length : 1;
        return this.translate.instant('GAME.NOTIFICATION.EFFECT_DISCARD_ENERGY', { name: pokemonName, count });
      }
      case 'STATUS_APPLIED': {
        const condition = CONDITION_LABELS[p['condition'] as string] ?? (p['condition'] as string);
        const name = p['pokemonName'] as string | undefined;
        return name
          ? this.translate.instant('GAME.NOTIFICATION.EFFECT_CONDITION', { name, condition })
          : this.translate.instant('GAME.NOTIFICATION.EFFECT_CONDITION', { name: this.translate.instant('GAME.NOTIFICATION.A_POKEMON'), condition });
      }
      case 'STATUS_BLOCKED': {
        const name = (p['targetPokemonName'] as string | undefined) ?? 'Pokemon';
        const condition = CONDITION_LABELS[p['attemptedStatus'] as string] ?? (p['attemptedStatus'] as string);
        return this.translate.instant('GAME.NOTIFICATION.EFFECT_BLOCKED', { condition, name });
      }
      case 'STATUS_REMOVED': {
        const name = (p['pokemonName'] as string | undefined) ?? 'Pokemon';
        const condition = CONDITION_LABELS[p['condition'] as string] ?? (p['condition'] as string);
        return this.translate.instant('GAME.NOTIFICATION.EFFECT_RECOVERED', { name, condition });
      }
      case 'BETWEEN_TURNS_DAMAGE': {
        const name = (p['pokemonName'] as string | undefined) ?? this.pokemonName(String(p['targetInstanceId'] ?? ''));
        const source = CONDITION_LABELS[p['source'] as string] ?? (p['source'] as string);
        return this.translate.instant('GAME.NOTIFICATION.EFFECT_BETWEEN_TURNS', { name, amount: p['amount'] ?? 0, source });
      }
      case 'MULLIGAN':
        return this.translate.instant('GAME.NOTIFICATION.OPPONENT_RESHUFFLED');
      case 'TURN_START':
        return this.translate.instant('GAME.NOTIFICATION.TURN_STARTED', { turnNumber: p['turnNumber'] ?? '' });
      case 'PLAYER_DISCONNECTED': {
        const isMe = Number(p['playerId']) === this.myUserId();
        const seconds = Number(p['graceSeconds'] ?? 90);
        return isMe
          ? `You disconnected. Reconnecting (${seconds}s grace)…`
          : `Opponent disconnected. ${seconds}s to reconnect.`;
      }
      case 'PLAYER_RECONNECTED': {
        const isMe = Number(p['playerId']) === this.myUserId();
        return isMe ? `You're back online.` : `Opponent reconnected.`;
      }
      case 'TURN_TIMEOUT': {
        const isMe = Number(p['playerId']) === this.myUserId();
        const count = Number(p['consecutiveTimeouts'] ?? 0);
        const limit = Number(p['consecutiveTimeoutLimit'] ?? 3);
        const suffix = count > 0 ? ` (${count}/${limit})` : '';
        return isMe ? `Your turn timed out${suffix}.` : `Opponent's turn timed out${suffix}.`;
      }
      case 'TURN_DEADLINE_EXPIRED': {
        const isMe = Number(p['playerId']) === this.myUserId();
        return isMe ? `Your turn ended.` : `Opponent's turn ended.`;
      }
      case 'CARD_SEARCHED': {
        const cardName = String(p['cardName'] ?? '');
        return this.translate.instant('GAME.NOTIFICATION.CARD_SEARCHED', { cardName });
      }
      default:
        return event.eventType;
    }
  }

  private typeFor(eventType: string): Toast['type'] {
    switch (eventType) {
      case 'POKEMON_KO': return 'ko';
      case 'PRIZE_AVAILABLE': return 'prize';
      case 'PRIZE_TAKEN': return 'prize';
      case 'STATUS_APPLIED': return 'status';
      case 'STATUS_BLOCKED': return 'info';
      case 'STATUS_REMOVED': return 'info';
      case 'DAMAGE_DEALT': return 'ko';
      case 'POKEMON_PLAYED': return 'info';
      case 'ENERGY_ATTACHED': return 'info';
      case 'TRAINER_PLAYED': return 'info';
      case 'ABILITY_USED': return 'info';
      case 'RETREAT': return 'info';
      case 'ACTIVE_REPLACED': return 'info';
      case 'ENERGY_DISCARDED': return 'info';
      case 'BETWEEN_TURNS_DAMAGE': return 'status';
      case 'MULLIGAN': return 'info';
      case 'TURN_START': return 'turn';
      case 'PLAYER_DISCONNECTED': return 'status';
      case 'PLAYER_RECONNECTED': return 'info';
      case 'TURN_TIMEOUT': return 'status';
      case 'CARD_SEARCHED': return 'info';
      default: return 'info';
    }
  }

  private laneFor(eventType: string): Toast['lane'] {
    switch (eventType) {
      case 'TURN_START':
        return 'turn';
      case 'ATTACK_DECLARED':
      case 'DAMAGE_DEALT':
      case 'POKEMON_KO':
      case 'ENERGY_DISCARDED':
        return 'battle';
      case 'STATUS_APPLIED':
      case 'STATUS_BLOCKED':
      case 'STATUS_REMOVED':
      case 'BETWEEN_TURNS_DAMAGE':
        return 'action';
      default:
        return 'action';
    }
  }

  private isOpponentAction(event: GameEvent): boolean {
    const actionEvents = new Set([
      'POKEMON_PLAYED',
      'ENERGY_ATTACHED',
      'TRAINER_PLAYED',
      'ABILITY_USED',
      'RETREAT',
      'ACTIVE_REPLACED',
      'PRIZE_TAKEN',
    ]);
    const playerId = Number(event.payload['playerId']);
    return actionEvents.has(event.eventType)
      && this.myUserId() !== null
      && playerId !== this.myUserId();
  }

  private playerLabel(playerId: unknown): string {
    const isMe = Number(playerId) === this.myUserId();
    const playerName = isMe ? this.myPlayerName().trim() : this.opponentPlayerName().trim();
    if (playerName) return playerName;
    return '';
  }

  private damageMessage(event: GameEvent): string {
    const p = event.payload;
    const attackerId = String(p['attackerId'] ?? '');
    const defenderId = String(p['defenderId'] ?? '');
    const damage = Number(p['finalDamage'] ?? 0);
    const attack = this.pendingAttack;
    const attackName = attack?.attackerId === attackerId ? attack.attackName : '';
    const attackerName = this.pokemonName(attackerId);
    const defenderName = this.pokemonName(defenderId);
    const modifiers: string[] = [];

    if (p['weaknessApplied']) modifiers.push(this.translate.instant('GAME.BOARD.WEAKNESS_X2'));
    if (p['resistanceApplied']) modifiers.push(this.translate.instant('GAME.BOARD.RESISTANCE_MINUS_20'));
    if (p['direct']) modifiers.push(this.translate.instant('GAME.BOARD.DIRECT_DAMAGE'));

    if (attack?.attackerId === attackerId && attack?.defenderId === defenderId) {
      this.pendingAttack = null;
      if (this.pendingAttackTimer) {
        clearTimeout(this.pendingAttackTimer);
        this.pendingAttackTimer = null;
      }
    }

    const base = attackName
      ? this.translate.instant('GAME.NOTIFICATION.ATTACK_DEALS', { attacker: attackerName, defender: defenderName, attack: attackName, damage })
      : this.translate.instant('GAME.NOTIFICATION.ATTACK_DEALS_FALLBACK', { attacker: attackerName, defender: defenderName, damage });
    return modifiers.length > 0 ? `${base} (${modifiers.join(', ')})` : base;
  }

  private pokemonName(instanceId: string): string {
    const state = this.ws.state();
    if (!state || instanceId.length === 0) return 'Pokémon';
    const boards = [state.player1, state.player2];
    for (const board of boards) {
      if (board.active?.instanceId === instanceId) return board.active.name;
      const benchMatch = board.bench.find((pokemon) => pokemon.instanceId === instanceId);
      if (benchMatch) return benchMatch.name;
    }
    return 'Pokémon';
  }
}
