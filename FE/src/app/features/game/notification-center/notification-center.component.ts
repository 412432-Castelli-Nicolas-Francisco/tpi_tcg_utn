import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { WebSocketService } from '../game-board/websocket.service';
import { GameEvent } from '../game-board/game.models';

interface Toast {
  id: number;
  message: string;
  type: 'ko' | 'prize' | 'status' | 'turn' | 'info';
}

const CONDITION_LABELS: Record<string, string> = {
  POISONED: 'Poisoned',
  BURNED: 'Burned',
  PARALYZED: 'Paralyzed',
  ASLEEP: 'Asleep',
  CONFUSED: 'Confused',
};

const TOAST_EVENTS = new Set([
  'ATTACK_DECLARED',
  'DAMAGE_DEALT',
  'POKEMON_KO',
  'PRIZE_AVAILABLE',
  'PRIZE_TAKEN',
  'ENERGY_DISCARDED',
  'STATUS_APPLIED',
  'STATUS_BLOCKED',
  'STATUS_REMOVED',
  'BETWEEN_TURNS_DAMAGE',
  'MULLIGAN',
  'TURN_START',
]);

let toastCounter = 0;
const TURN_NOTIFICATION_DELAY_MS = 650;

@Component({
  selector: 'app-notification-center',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="notification-center">
      @for (toast of toasts(); track toast.id) {
        <div
          class="toast toast--{{ toast.type }}"
          [class.toast--turn-position]="toast.type === 'turn'">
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
      position: fixed;
      top: var(--message-lane-top, calc(50% - 4.5rem));
      right: var(--message-lane-right, 20rem);
      width: var(--message-lane-width, 260px);
      max-width: calc(100vw - 2rem);
      padding: 0.6rem 1rem;
      border-radius: 0.5rem;
      color: white;
      font-weight: 600;
      font-size: .85rem;
      line-height: 1.25;
      text-align: center;
      box-shadow: 0 4px 12px rgba(0,0,0,.5);
      animation: slideInRight 0.25s ease;
      border-right: 3px solid rgba(255,255,255,.4);
    }
    .toast:nth-child(2) { transform: translateY(calc(100% + .4rem)); }
    .toast:nth-child(3) { transform: translateY(calc(200% + .8rem)); }
    .toast:nth-child(4) { transform: translateY(calc(300% + 1.2rem)); }
    .toast--turn-position {
      top: calc(50% + 1.1rem);
      right: auto;
      left: 1rem;
      width: clamp(190px, 15vw, 270px);
      animation-name: slideInLeft;
    }
    .toast--ko { background: linear-gradient(90deg, #991b1b, #dc2626); }
    .toast--prize { background: linear-gradient(90deg, #92400e, #d97706); }
    .toast--status { background: linear-gradient(90deg, #5b21b6, #7c3aed); }
    .toast--turn { background: linear-gradient(90deg, #1e40af, #2563eb); }
    .toast--info { background: linear-gradient(90deg, #1f2937, #374151); }
    @keyframes slideInRight {
      from { transform: translateX(24px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideInLeft {
      from { transform: translateX(-24px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    @media (max-width: 900px) {
      .toast {
        top: auto;
        right: 1rem;
        bottom: 5.5rem;
        width: min(280px, calc(100vw - 2rem));
      }
      .toast--turn-position {
        left: 1rem;
        bottom: auto;
        top: calc(50% + 2rem);
        width: min(260px, calc(100vw - 2rem));
      }
    }
  `],
  host: { class: 'block' },
})
export class NotificationCenterComponent implements OnDestroy {
  private readonly ws = inject(WebSocketService);
  private readonly turnSound = new Audio('/audio/turn-notification.m4a');
  private readonly attackHitSound = new Audio('/audio/attack-hit.m4a');

  readonly myUserId = input<number | null>(null);

  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = computed(() => this._toasts());

  private readonly timers: ReturnType<typeof setTimeout>[] = [];
  private readonly pollHandle: ReturnType<typeof setInterval>;
  private pendingAttack: { attackerId: string; defenderId: string; attackName: string } | null = null;
  private pendingAttackTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    let prevEvent: GameEvent | null = null;
    this.pollHandle = setInterval(() => {
      const event = this.ws.lastEvent();
      if (!event || event === prevEvent || !TOAST_EVENTS.has(event.eventType)) return;
      prevEvent = event;
      // MULLIGAN for own player is handled by the game-board modal — skip it here
      if (event.eventType === 'MULLIGAN' && event.payload['playerId'] === this.myUserId()) return;
      if (event.eventType === 'TURN_START') {
        const timer = setTimeout(() => {
          this.push(event);
          this.playTurnSound();
        }, TURN_NOTIFICATION_DELAY_MS);
        this.timers.push(timer);
        return;
      }
      if (event.eventType === 'ATTACK_DECLARED') {
        this.pendingAttack = {
          attackerId: String(event.payload['attackerId'] ?? ''),
          defenderId: String(event.payload['defenderId'] ?? ''),
          attackName: String(event.payload['attackName'] ?? ''),
        };
        if (this.pendingAttackTimer) clearTimeout(this.pendingAttackTimer);
        this.pendingAttackTimer = setTimeout(() => {
          if (!this.pendingAttack) return;
          const attack = this.pendingAttack;
          this.pendingAttack = null;
          this.pushMessage(
            `${this.pokemonName(attack.attackerId)} ataca a ${this.pokemonName(attack.defenderId)} con ${attack.attackName}.`,
            'ko'
          );
        }, 900);
        this.timers.push(this.pendingAttackTimer);
        return;
      }
      this.push(event);
    }, 100);
  }

  ngOnDestroy(): void {
    clearInterval(this.pollHandle);
    if (this.pendingAttackTimer) clearTimeout(this.pendingAttackTimer);
    this.timers.forEach(clearTimeout);
  }

  private push(event: GameEvent): void {
    if (this.isDamagingAttack(event)) {
      this.playAttackHitSound();
    }
    this.pushMessage(this.messageFor(event), this.typeFor(event.eventType));
  }

  private pushMessage(message: string, type: Toast['type']): void {
    const toast: Toast = {
      id: ++toastCounter,
      message,
      type,
    };
    this._toasts.update((t) => [...t, toast]);
    const timer = setTimeout(() => {
      this._toasts.update((t) => t.filter((x) => x.id !== toast.id));
    }, 3000);
    this.timers.push(timer);
  }

  private playTurnSound(): void {
    this.turnSound.currentTime = 0;
    this.turnSound.volume = 0.42;
    this.turnSound.play().catch(() => {
      // Browsers may still block this if the match was entered with audio disabled.
    });
  }

  private playAttackHitSound(): void {
    this.attackHitSound.currentTime = 0;
    this.attackHitSound.volume = 0.46;
    this.attackHitSound.play().catch(() => {
      // Browsers may still block this if the match was entered with audio disabled.
    });
  }

  private isDamagingAttack(event: GameEvent): boolean {
    return event.eventType === 'DAMAGE_DEALT' && Number(event.payload['finalDamage'] ?? 0) > 0;
  }

  private messageFor(event: GameEvent): string {
    const p = event.payload;
    switch (event.eventType) {
      case 'POKEMON_KO':
        return `Pokémon knocked out!`;
      case 'DAMAGE_DEALT':
        return this.damageMessage(event);
      case 'PRIZE_AVAILABLE':
        return p['playerId'] === this.myUserId()
          ? `¡KO! Tomá tu premio.`
          : `El rival debe tomar un premio.`;
      case 'PRIZE_TAKEN':
        return `Prize card taken!`;
      case 'ENERGY_DISCARDED': {
        const pokemonName = this.pokemonName(String(p['pokemonInstanceId'] ?? ''));
        const count = Array.isArray(p['cardIds']) ? p['cardIds'].length : 1;
        return `Efecto: ${pokemonName} descarta ${count} energia(s).`;
      }
      case 'STATUS_APPLIED': {
        const condition = CONDITION_LABELS[p['condition'] as string] ?? (p['condition'] as string);
        const name = p['pokemonName'] as string | undefined;
        return name ? `Efecto: ${name} queda ${condition}.` : `Efecto aplicado: ${condition}.`;
      }
      case 'STATUS_BLOCKED': {
        const name = (p['targetPokemonName'] as string | undefined) ?? 'Pokémon';
        const condition = CONDITION_LABELS[p['attemptedStatus'] as string] ?? (p['attemptedStatus'] as string);
        return `Efecto bloqueado: ${condition} no afecta a ${name}.`;
      }
      case 'STATUS_REMOVED': {
        const name = (p['pokemonName'] as string | undefined) ?? 'Pokémon';
        const condition = CONDITION_LABELS[p['condition'] as string] ?? (p['condition'] as string);
        return `Efecto: ${name} se recupera de ${condition}.`;
      }
      case 'BETWEEN_TURNS_DAMAGE': {
        const name = (p['pokemonName'] as string | undefined) ?? this.pokemonName(String(p['targetInstanceId'] ?? ''));
        const source = CONDITION_LABELS[p['source'] as string] ?? (p['source'] as string);
        return `Efecto entre turnos: ${name} recibe ${p['amount'] ?? 0} de dano por ${source}.`;
      }
      case 'MULLIGAN':
        return `Opponent reshuffled their hand`;
      case 'TURN_START':
        return `Turn ${p['turnNumber'] ?? ''} started`;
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
      case 'ENERGY_DISCARDED': return 'info';
      case 'BETWEEN_TURNS_DAMAGE': return 'status';
      case 'MULLIGAN': return 'info';
      case 'TURN_START': return 'turn';
      default: return 'info';
    }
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

    if (p['weaknessApplied']) modifiers.push('debilidad x2');
    if (p['resistanceApplied']) modifiers.push('resistencia -20');
    if (p['direct']) modifiers.push('dano directo');

    if (attack?.attackerId === attackerId && attack?.defenderId === defenderId) {
      this.pendingAttack = null;
      if (this.pendingAttackTimer) {
        clearTimeout(this.pendingAttackTimer);
        this.pendingAttackTimer = null;
      }
    }

    const base = attackName
      ? `${attackerName} ataca a ${defenderName} con ${attackName} y quita ${damage}.`
      : `${attackerName} quita ${damage} a ${defenderName}.`;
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
