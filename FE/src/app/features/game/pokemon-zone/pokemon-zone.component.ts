import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  input,
  output,
  signal,
} from '@angular/core';
import { InPlayPokemonDTO, StatusCondition } from '../game-board/game.models';

const STATUS_COLORS: Record<StatusCondition, string> = {
  [StatusCondition.POISONED]: '#a855f7',
  [StatusCondition.BURNED]: '#f97316',
  [StatusCondition.PARALYZED]: '#eab308',
  [StatusCondition.ASLEEP]: '#6366f1',
  [StatusCondition.CONFUSED]: '#ec4899',
};

const STATUS_LABELS: Record<StatusCondition, string> = {
  [StatusCondition.POISONED]: 'PSN',
  [StatusCondition.BURNED]: 'BRN',
  [StatusCondition.PARALYZED]: 'PAR',
  [StatusCondition.ASLEEP]: 'SLP',
  [StatusCondition.CONFUSED]: 'CNF',
};

@Component({
  selector: 'app-pokemon-zone',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (pokemon(); as p) {
      <div
        class="pokemon-zone"
        [class.selected]="selected()"
        [class.is-active]="isActive()"
        (click)="select.emit(p)"
        (contextmenu)="onContextMenu($event, p.cardId)"
      >
        @if (!imageError()) {
          <img
            class="card-img"
            [src]="cardImageUrl(p)"
            alt=""
            loading="lazy"
            draggable="false"
            (error)="imageError.set(true)"
          />
        } @else {
          <div class="card-back">
            <span class="card-back-name">{{ p.name }}</span>
          </div>
        }

        <div class="card-overlay">
          <div class="hp-row">
            <div class="hp-bar-wrapper">
              <div
                class="hp-bar"
                [style.width.%]="hpPercent(p)"
                [style.background-color]="hpColor(p)"
              ></div>
            </div>
            <span class="hp-text">{{ p.currentHp }}/{{ p.maxHp }}</span>
          </div>

          @if (p.statusConditions.length > 0) {
            <div class="status-badges">
              @for (s of p.statusConditions; track s) {
                <span
                  class="status-badge"
                  [style.background-color]="statusColor(s)"
                >{{ statusLabel(s) }}</span>
              }
            </div>
          }

          @if (p.attachedEnergies.length > 0) {
            <div class="energies">
              @for (e of p.attachedEnergies; track $index) {
                <span class="energy-icon">{{ e[0] }}</span>
              }
            </div>
          }
        </div>

        @if (p.ex) { <span class="badge-ex">EX</span> }
        @if (p.mega) { <span class="badge-mega">M</span> }
        @if (hasActivatableAbility()) { <span class="badge-ability">★</span> }
      </div>
    } @else {
      <div class="pokemon-zone pokemon-zone--empty">
        <span class="empty-label">{{ emptyLabel() }}</span>
      </div>
    }
  `,
  styles: [`
    :host { display: block; }
    .pokemon-zone {
      width: 100%;
      aspect-ratio: 2.5 / 3.5;
      border: 2px solid #374151;
      border-radius: 0.5rem;
      cursor: pointer;
      position: relative;
      background: #1f2937;
      overflow: hidden;
      transition: border-color 0.15s, transform 0.15s, box-shadow 0.15s;
    }
    .pokemon-zone.selected { border-color: #3b82f6; }
    .pokemon-zone.is-active {
      border-color: var(--gold);
      box-shadow: 0 0 14px rgba(232, 197, 71, 0.55), 0 0 0 1px var(--gold-light) inset;
      transform: scale(1.04);
    }
    .pokemon-zone--empty {
      display: flex; align-items: center; justify-content: center;
      border-style: dashed; cursor: default;
    }
    .empty-label { color: #6b7280; font-size: 0.7rem; }
    .card-img {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      object-fit: cover;
      border-radius: 0.25rem;
      display: block;
    }
    .card-overlay {
      position: absolute;
      left: 0; right: 0; bottom: 0;
      padding: 4px 5px 5px;
      display: flex; flex-direction: column; gap: 3px;
      background: linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.75) 60%, rgba(0,0,0,0.9) 100%);
      pointer-events: none;
    }
    .hp-row { display: flex; align-items: center; gap: 4px; }
    .hp-bar-wrapper { flex: 1; height: 6px; background: rgba(55,65,81,.9); border-radius: 3px; overflow: hidden; }
    .hp-bar { height: 100%; border-radius: 3px; transition: width 0.3s; }
    .hp-text { font-size: 0.6rem; color: #fff; font-weight: 700; text-shadow: 0 1px 2px rgba(0,0,0,.8); white-space: nowrap; }
    .status-badges { display: flex; flex-wrap: wrap; gap: 2px; }
    .status-badge { font-size: 0.55rem; padding: 1px 4px; border-radius: 3px; color: white; font-weight: 700; }
    .energies { display: flex; flex-wrap: wrap; gap: 2px; }
    .energy-icon { width: 13px; height: 13px; background: #374151; border-radius: 50%;
      font-size: 0.5rem; display: flex; align-items: center; justify-content: center; color: #fff; }
    .badge-ex { position: absolute; top: 2px; right: 2px; background: #f59e0b; color: #000;
      font-size: 0.55rem; font-weight: 700; padding: 1px 3px; border-radius: 2px; }
    .badge-mega { position: absolute; top: 2px; left: 2px; background: #8b5cf6; color: #fff;
      font-size: 0.55rem; font-weight: 700; padding: 1px 3px; border-radius: 2px; }
    .badge-ability { position: absolute; bottom: 2px; right: 2px; background: #0ea5e9; color: #fff;
      font-size: 0.6rem; font-weight: 700; padding: 1px 4px; border-radius: 2px; }
    .card-back {
      position: absolute; inset: 0;
      background: linear-gradient(135deg, #1a3a6b 0%, #0d2244 50%, #1a3a6b 100%);
      display: flex; align-items: center; justify-content: center;
      border-radius: 0.25rem;
    }
    .card-back::before {
      content: '';
      position: absolute; inset: 6px;
      border: 1px solid rgba(255,255,255,0.15);
      border-radius: 3px;
    }
    .card-back-name {
      font-size: 0.55rem; color: rgba(255,255,255,0.6);
      text-align: center; padding: 2px; word-break: break-word;
      max-width: 80%;
    }
  `],
  host: { class: 'block' },
})
export class PokemonZoneComponent {
  readonly pokemon = input<InPlayPokemonDTO | null>(null);
  readonly selected = input<boolean>(false);
  readonly isActive = input<boolean>(false);
  readonly emptyLabel = input<string>('Empty');

  readonly select = output<InPlayPokemonDTO>();
  readonly zoomRequested = output<string>();

  readonly imageError = signal(false);

  constructor() {
    effect(() => {
      this.pokemon(); // track changes
      this.imageError.set(false);
    });
  }

  onContextMenu(event: MouseEvent, cardId: string): void {
    event.preventDefault();
    event.stopPropagation();
    this.zoomRequested.emit(cardId);
  }

  protected readonly hasActivatableAbility = computed(() => {
    const p = this.pokemon();
    if (!p) return false;
    return (p.abilities ?? []).some(
      a => a.activated && !(p.abilitiesUsedThisTurn ?? []).includes(a.name)
    );
  });

  cardImageUrl(p: InPlayPokemonDTO): string {
    return p.imageSmallUrl ?? `/api/cards/${p.cardId}/image/small`;
  }

  hpPercent(p: InPlayPokemonDTO): number {
    if (p.maxHp === 0) return 0;
    return Math.max(0, (p.currentHp / p.maxHp) * 100);
  }

  hpColor(p: InPlayPokemonDTO): string {
    const pct = this.hpPercent(p);
    if (pct > 50) return '#22c55e';
    if (pct > 25) return '#f59e0b';
    return '#ef4444';
  }

  statusColor(s: StatusCondition): string {
    return STATUS_COLORS[s] ?? '#6b7280';
  }

  statusLabel(s: StatusCondition): string {
    return STATUS_LABELS[s] ?? s;
  }
}
