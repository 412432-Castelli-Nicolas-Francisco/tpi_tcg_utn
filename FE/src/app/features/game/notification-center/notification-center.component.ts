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
  'POKEMON_KO',
  'PRIZE_TAKEN',
  'STATUS_APPLIED',
  'STATUS_BLOCKED',
  'STATUS_REMOVED',
  'MULLIGAN',
  'TURN_START',
]);

let toastCounter = 0;

@Component({
  selector: 'app-notification-center',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="notification-center">
      @for (toast of toasts(); track toast.id) {
        <div class="toast toast--{{ toast.type }}">{{ toast.message }}</div>
      }
    </div>
  `,
  styles: [`
    .notification-center {
      position: fixed;
      top: calc(50% + 1.6rem);
      left: 0.75rem;
      z-index: var(--z-toasts, 50);
      display: flex;
      flex-direction: column;
      gap: 0.4rem;
      pointer-events: none;
      max-width: 230px;
    }
    .toast {
      padding: 0.6rem 1rem;
      border-radius: 0.5rem;
      color: white;
      font-weight: 600;
      font-size: .85rem;
      box-shadow: 0 4px 12px rgba(0,0,0,.5);
      animation: slideInLeft 0.25s ease;
      border-left: 3px solid rgba(255,255,255,.4);
    }
    .toast--ko { background: linear-gradient(90deg, #991b1b, #dc2626); }
    .toast--prize { background: linear-gradient(90deg, #92400e, #d97706); }
    .toast--status { background: linear-gradient(90deg, #5b21b6, #7c3aed); }
    .toast--turn { background: linear-gradient(90deg, #1e40af, #2563eb); }
    .toast--info { background: linear-gradient(90deg, #1f2937, #374151); }
    @keyframes slideInLeft {
      from { transform: translateX(-100%); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
  `],
  host: { class: 'block' },
})
export class NotificationCenterComponent implements OnDestroy {
  private readonly ws = inject(WebSocketService);

  readonly myUserId = input<number | null>(null);

  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = computed(() => this._toasts());

  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    let prevEvent: GameEvent | null = null;
    setInterval(() => {
      const event = this.ws.lastEvent();
      if (!event || event === prevEvent || !TOAST_EVENTS.has(event.eventType)) return;
      prevEvent = event;
      // MULLIGAN for own player is handled by the game-board modal — skip it here
      if (event.eventType === 'MULLIGAN' && event.payload['playerId'] === this.myUserId()) return;
      this.push(event);
    }, 100);
  }

  ngOnDestroy(): void {
    this.timers.forEach(clearTimeout);
  }

  private push(event: GameEvent): void {
    const toast: Toast = {
      id: ++toastCounter,
      message: this.messageFor(event),
      type: this.typeFor(event.eventType),
    };
    this._toasts.update((t) => [...t, toast]);
    const timer = setTimeout(() => {
      this._toasts.update((t) => t.filter((x) => x.id !== toast.id));
    }, 3000);
    this.timers.push(timer);
  }

  private messageFor(event: GameEvent): string {
    const p = event.payload;
    switch (event.eventType) {
      case 'POKEMON_KO':
        return `Pokémon knocked out!`;
      case 'PRIZE_TAKEN':
        return `Prize card taken!`;
      case 'STATUS_APPLIED': {
        const condition = CONDITION_LABELS[p['condition'] as string] ?? (p['condition'] as string);
        const name = p['pokemonName'] as string | undefined;
        return name ? `${name} is now ${condition}` : `Status applied: ${condition}`;
      }
      case 'STATUS_BLOCKED': {
        const name = (p['targetPokemonName'] as string | undefined) ?? 'Pokémon';
        return `Doesn't affect ${name}!`;
      }
      case 'STATUS_REMOVED': {
        const name = (p['pokemonName'] as string | undefined) ?? 'Pokémon';
        const condition = CONDITION_LABELS[p['condition'] as string] ?? (p['condition'] as string);
        return `${name} recovered from ${condition}`;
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
      case 'PRIZE_TAKEN': return 'prize';
      case 'STATUS_APPLIED': return 'status';
      case 'STATUS_BLOCKED': return 'info';
      case 'STATUS_REMOVED': return 'info';
      case 'MULLIGAN': return 'info';
      case 'TURN_START': return 'turn';
      default: return 'info';
    }
  }
}
