import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  input,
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
const TOAST_LIFETIME_MS = 3800;
const TOAST_STACK_GAP_PX = 58;

@Component({
  selector: 'app-notification-center',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="notification-center">
      @for (toast of toasts(); track toast.id) {
        <div
          class="toast toast--{{ toast.type }}"
          role="status"
          aria-live="polite"
          [class.toast--battle-position]="toast.lane === 'battle'"
          [class.toast--action-position]="toast.lane === 'action'"
          [class.toast--turn-position]="toast.lane === 'turn'"
          [style.--toast-offset.px]="toast.offsetPx">
          {{ toast.message }}
        </div>
      }
    </div>
  `,
  styles: [`
    .notification-center {
      position: fixed;
      inset: 0;
      z-index: var(--z-toasts, 50);
      pointer-events: none;
    }
    .toast {
      --toast-accent: var(--gold, #c9a227);
      --toast-tint: rgba(201, 162, 39, .08);
      position: fixed;
      top: var(--message-lane-top, calc(50% - 4.5rem));
      width: var(--message-lane-width, 260px);
      max-width: calc(100vw - 2rem);
      min-height: 2.75rem;
      padding: .65rem .85rem;
      border: 1px solid color-mix(in srgb, var(--toast-accent) 28%, transparent);
      border-radius: 8px;
      background: var(--toast-tint);
      color: var(--toast-accent);
      font-family: var(--font-family-base);
      font-weight: 400;
      font-size: .8rem;
      line-height: 1.35;
      text-align: center;
      box-shadow: 0 12px 28px rgba(0,0,0,.5);
      backdrop-filter: blur(10px);
      animation: slideInRight var(--game-modal-duration, 180ms) ease-out;
      transform: translateY(var(--toast-offset, 0px));
    }
    .toast--battle-position {
      right: var(--message-lane-right, 20rem);
    }
    .toast--action-position {
      left: 1rem;
      width: clamp(190px, 15vw, 270px);
      animation-name: slideInLeft;
    }
    .toast--turn-position {
      top: calc(50% + 1.1rem);
      right: auto;
      left: 1rem;
      width: clamp(190px, 15vw, 270px);
      animation-name: slideInLeft;
    }
    .toast--ko { --toast-accent: #f43f5e; --toast-tint: rgba(244, 63, 94, .08); }
    .toast--prize { --toast-accent: #c9a227; --toast-tint: rgba(201, 162, 39, .08); }
    .toast--status { --toast-accent: #a78bfa; --toast-tint: rgba(167, 139, 250, .08); }
    .toast--turn { --toast-accent: #e8c547; --toast-tint: rgba(201, 162, 39, .08); }
    .toast--info { --toast-accent: #8a8090; --toast-tint: rgba(138, 128, 144, .08); }
    @keyframes slideInRight {
      from { transform: translate(24px, var(--toast-offset, 0px)); opacity: 0; }
      to { transform: translate(0, var(--toast-offset, 0px)); opacity: 1; }
    }
    @keyframes slideInLeft {
      from { transform: translate(-24px, var(--toast-offset, 0px)); opacity: 0; }
      to { transform: translate(0, var(--toast-offset, 0px)); opacity: 1; }
    }
    @media (max-width: 900px) {
      .toast {
        top: auto;
        bottom: 5.5rem;
        width: min(280px, calc(100vw - 2rem));
      }
      .toast--battle-position { right: 1rem; }
      .toast--action-position { left: 1rem; bottom: 9.25rem; }
      .toast--turn-position {
        left: 1rem;
        bottom: auto;
        top: calc(50% + 2rem);
        width: min(260px, calc(100vw - 2rem));
      }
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

  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = computed(() => this._toasts());

  private readonly timers: ReturnType<typeof setTimeout>[] = [];
  private queueTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly toastQueue: QueuedToast[] = [];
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
  }

  ngOnDestroy(): void {
    if (this.pendingAttackTimer) clearTimeout(this.pendingAttackTimer);
    if (this.queueTimer) clearTimeout(this.queueTimer);
    this.timers.forEach(clearTimeout);
  }

  private handleToastEvent(event: GameEvent): void {
    if (!TOAST_EVENTS.has(event.eventType)) return;
    // MULLIGAN for own player is handled by the game-board modal — skip it here
    if (event.eventType === 'MULLIGAN' && event.payload['playerId'] === this.myUserId()) return;
    this.enqueue(event);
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
      case 'STATUS_APPLIED':
      case 'STATUS_BLOCKED':
      case 'STATUS_REMOVED':
      case 'BETWEEN_TURNS_DAMAGE':
      case 'ENERGY_DISCARDED':
        return 'battle';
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
    return Number(playerId) === this.myUserId()
      ? this.translate.instant('GAME.NOTIFICATION.YOU_LABEL')
      : this.translate.instant('GAME.NOTIFICATION.OPPONENT_LABEL');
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
