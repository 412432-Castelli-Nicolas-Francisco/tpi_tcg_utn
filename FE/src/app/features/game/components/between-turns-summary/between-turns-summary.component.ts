import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { WebSocketService } from '../../services/websocket.service';

interface BetweenTurnsItem {
  id: number;
  label: string;
  detail: string;
}

let itemCounter = 0;

function formatSource(source: string): string {
  switch (source) {
    case 'BURNED': return 'Burn';
    case 'POISONED': return 'Poison';
    default: return source;
  }
}

function formatCondition(condition: string): string {
  switch (condition) {
    case 'PARALYZED': return 'Paralysis';
    case 'ASLEEP': return 'Sleep';
    case 'BURNED': return 'Burn';
    case 'POISONED': return 'Poison';
    case 'CONFUSED': return 'Confusion';
    default: return condition;
  }
}

@Component({
  selector: 'app-between-turns-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (visible()) {
      <div class="bts-panel">
        <p class="bts-heading">Between turns</p>
        <ul class="bts-list">
          @for (item of items(); track item.id) {
            <li class="bts-item">
              <span class="bts-label">{{ item.label }}</span>
              <span class="bts-detail">{{ item.detail }}</span>
            </li>
          }
        </ul>
      </div>
    }
  `,
  styles: [`
    .bts-panel {
      position: fixed;
      bottom: 5rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 150;
      background: rgba(10, 10, 20, 0.92);
      border: 1px solid #4b5563;
      border-radius: 0.5rem;
      padding: 0.75rem 1.25rem;
      min-width: 280px;
      max-width: 420px;
      color: #e8e8e8;
      animation: btsIn 0.2s ease-out;
    }
    @keyframes btsIn {
      from { opacity: 0; transform: translateX(-50%) translateY(8px); }
      to   { opacity: 1; transform: translateX(-50%) translateY(0); }
    }
    .bts-heading {
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: #9ca3af;
      margin: 0 0 0.5rem;
    }
    .bts-list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
    }
    .bts-item {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      font-size: 0.875rem;
    }
    .bts-label { color: #d1d5db; }
    .bts-detail { color: #f59e0b; font-weight: 600; white-space: nowrap; }
  `],
  host: { class: 'block' },
})
export class BetweenTurnsSummaryComponent {
  private readonly ws = inject(WebSocketService);

  private readonly _items = signal<BetweenTurnsItem[]>([]);
  readonly items = computed(() => this._items());
  readonly visible = computed(() => this._items().length > 0);

  constructor() {
    effect(() => {
      const event = this.ws.lastEvent();
      if (!event) return;
      const p = event.payload;

      switch (event.eventType) {
        case 'BETWEEN_TURNS_DAMAGE': {
          const source = p['source'] as string;
          const name = p['pokemonName'] as string;
          const amount = p['amount'] as number;
          this._items.update(list => [...list, {
            id: ++itemCounter,
            label: name,
            detail: `-${amount} HP (${formatSource(source)})`,
          }]);
          break;
        }
        case 'COIN_FLIP': {
          const source = p['source'] as string | undefined;
          if (source === 'BURNED' || source === 'ASLEEP') {
            const result = p['result'] as string;
            const sourceLabel = source === 'BURNED' ? 'Burn' : 'Sleep';
            const resultText = source === 'BURNED'
              ? (result === 'HEADS' ? 'Cured!' : 'Burn remains')
              : (result === 'HEADS' ? 'Woke up!' : 'Still asleep');
            this._items.update(list => [...list, {
              id: ++itemCounter,
              label: `${sourceLabel} check: ${result}`,
              detail: resultText,
            }]);
          }
          break;
        }
        case 'STATUS_REMOVED': {
          const reason = p['reason'] as string;
          if (reason === 'WOKE_UP' || reason === 'PARALYSIS_EXPIRED') {
            const name = p['pokemonName'] as string;
            const condition = p['condition'] as string;
            this._items.update(list => [...list, {
              id: ++itemCounter,
              label: name,
              detail: `Recovered from ${formatCondition(condition)}`,
            }]);
          }
          break;
        }
        case 'TURN_START':
          this._items.set([]);
          break;
      }
    });
  }
}
