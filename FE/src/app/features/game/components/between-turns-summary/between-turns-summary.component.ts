import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { EventSequencerService } from '../../services/event-sequencer.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

interface BetweenTurnsItem {
  id: number;
  label: string;
  detail: string;
}

let itemCounter = 0;

function formatSource(translate: TranslateService, source: string): string {
  switch (source) {
    case 'BURNED': return translate.instant('GAME.BOARD.BURNED');
    case 'POISONED': return translate.instant('GAME.BOARD.POISONED');
    default: return source;
  }
}

function formatCondition(translate: TranslateService, condition: string): string {
  switch (condition) {
    case 'PARALYZED': return translate.instant('GAME.BOARD.PARALYZED');
    case 'ASLEEP': return translate.instant('GAME.BOARD.ASLEEP');
    case 'BURNED': return translate.instant('GAME.BOARD.BURNED');
    case 'POISONED': return translate.instant('GAME.BOARD.POISONED');
    case 'CONFUSED': return translate.instant('GAME.BOARD.CONFUSED');
    default: return condition;
  }
}

@Component({
  selector: 'app-between-turns-summary',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    @if (visible()) {
      <div class="bts-panel">
        <p class="bts-heading">{{ 'GAME.BOARD.BETWEEN_TURNS' | translate }}</p>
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
      top: calc(var(--message-lane-top, calc(50% - 4.5rem)) + 5.25rem);
      right: var(--message-lane-right, 20rem);
      transform: none;
      z-index: var(--z-modals, 40);
      background: rgba(201, 162, 39, .08);
      border: 1px solid rgba(201, 162, 39, .2);
      border-radius: 8px;
      padding: 0.75rem 1rem;
      width: var(--message-lane-width, 260px);
      min-width: 180px;
      max-width: calc(100vw - 2rem);
      color: var(--text-primary, #f0e8d0);
      font-family: var(--font-family-base);
      text-align: center;
      box-shadow: 0 12px 28px rgba(0,0,0,.5);
      animation: btsIn 0.25s ease-out;
    }
    @keyframes btsIn {
      from { opacity: 0; transform: translateX(8px) scale(.96); }
      to   { opacity: 1; transform: none; }
    }
    .bts-heading {
      font-size: 0.7rem;
      font-family: var(--font-family-base);
      font-weight: 400;
      text-transform: uppercase;
      letter-spacing: 0.1em;
      color: var(--gold-dim, #8a6e1a);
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
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: .2rem;
      font-size: 0.875rem;
    }
    .bts-label { color: var(--text-secondary, #8a8090); }
    .bts-detail { color: var(--gold, #c9a227); font-weight: 400; white-space: nowrap; }
    @media (max-width: 900px) {
      .bts-panel {
        top: auto;
        right: 1rem;
        bottom: 1rem;
        width: min(280px, calc(100vw - 2rem));
      }
    }
  `],
  host: { class: 'block' },
})
export class BetweenTurnsSummaryComponent implements OnDestroy {
  private readonly sequencer = inject(EventSequencerService);
  private readonly translate = inject(TranslateService);

  private readonly _items = signal<BetweenTurnsItem[]>([]);
  readonly items = computed(() => this._items());
  readonly visible = computed(() => this._items().length > 0);

  private _autoClearHandle: ReturnType<typeof setTimeout> | null = null;

  ngOnDestroy(): void {
    this._items.set([]);
    if (this._autoClearHandle !== null) {
      clearTimeout(this._autoClearHandle);
      this._autoClearHandle = null;
    }
  }

  private scheduleAutoClear(): void {
    if (this._autoClearHandle !== null) clearTimeout(this._autoClearHandle);
    // Safety valve: if TURN_START is missed for any reason, clear after 8s.
    this._autoClearHandle = setTimeout(() => {
      this._items.set([]);
      this._autoClearHandle = null;
    }, 8000);
  }

  constructor() {
    // Consume from the EventSequencer (post-dispatch), not raw ws.lastEvent(),
    // so summary entries appear after the matching animation finishes instead
    // of racing it.
    effect(() => {
      const event = this.sequencer.lastSequencedEvent();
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
            detail: this.translate.instant('GAME.BOARD.DAMAGE_FORMAT', { amount, source: formatSource(this.translate, source) }),
          }]);
          this.scheduleAutoClear();
          break;
        }
        case 'COIN_FLIP': {
          const source = p['source'] as string | undefined;
          if (source === 'BURNED' || source === 'ASLEEP') {
            const result = p['result'] as string;
            const sourceLabel = source === 'BURNED' ? this.translate.instant('GAME.BOARD.BURNED') : this.translate.instant('GAME.BOARD.ASLEEP');
            const resultText = source === 'BURNED'
              ? (result === 'HEADS' ? this.translate.instant('GAME.BOARD.CURED') : this.translate.instant('GAME.BOARD.BURN_REMAINS'))
              : (result === 'HEADS' ? this.translate.instant('GAME.BOARD.WOKE_UP') : this.translate.instant('GAME.BOARD.STILL_ASLEEP'));
            this._items.update(list => [...list, {
              id: ++itemCounter,
              label: this.translate.instant('GAME.BOARD.CHECK_RESULT', { source: sourceLabel, result }),
              detail: resultText,
            }]);
            this.scheduleAutoClear();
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
              detail: this.translate.instant('GAME.NOTIFICATION.EFFECT_RECOVERED', { name, condition: formatCondition(this.translate, condition) }),
            }]);
            this.scheduleAutoClear();
          }
          break;
        }
        case 'TURN_START':
          if (this._autoClearHandle !== null) {
            clearTimeout(this._autoClearHandle);
            this._autoClearHandle = null;
          }
          this._items.set([]);
          break;
      }
    });
  }
}
