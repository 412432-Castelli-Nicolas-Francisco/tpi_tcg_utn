import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  inject,
  signal,
} from '@angular/core';
import { WebSocketService } from '../game-board/websocket.service';
import { GameEvent } from '../game-board/game.models';

interface Toast {
  id: number;
  message: string;
  type: 'ko' | 'prize' | 'status' | 'turn' | 'info';
}

const TOAST_EVENTS = new Set([
  'POKEMON_KO',
  'PRIZE_TAKEN',
  'STATUS_APPLIED',
  'TURN_START',
]);

let toastCounter = 0;

@Component({
  selector: 'app-notification-center',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notification-center.component.html',
  styleUrl: './notification-center.component.css',
  host: { class: 'block' },
})
export class NotificationCenterComponent implements OnDestroy {
  private readonly ws = inject(WebSocketService);

  private readonly _toasts = signal<Toast[]>([]);
  readonly toasts = computed(() => this._toasts());

  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  constructor() {
    let prevEvent: GameEvent | null = null;
    setInterval(() => {
      const event = this.ws.lastEvent();
      if (event && event !== prevEvent && TOAST_EVENTS.has(event.eventType)) {
        prevEvent = event;
        this.push(event);
      }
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
    switch (event.eventType) {
      case 'POKEMON_KO':
        return `Pokémon knocked out!`;
      case 'PRIZE_TAKEN':
        return `Prize card taken!`;
      case 'STATUS_APPLIED':
        return `Status condition applied: ${event.payload['status'] ?? ''}`;
      case 'TURN_START':
        return `Turn ${event.payload['turnNumber'] ?? ''} started`;
      default:
        return event.eventType;
    }
  }

  private typeFor(eventType: string): Toast['type'] {
    switch (eventType) {
      case 'POKEMON_KO': return 'ko';
      case 'PRIZE_TAKEN': return 'prize';
      case 'STATUS_APPLIED': return 'status';
      case 'TURN_START': return 'turn';
      default: return 'info';
    }
  }
}
