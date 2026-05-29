import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';
import { InPlayPokemonDTO, StatusCondition } from '../../models/game.models';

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
        (click)="select.emit(p)"
      >
        <img
          class="card-img"
          [src]="cardImageUrl(p.cardId)"
          [alt]="p.name"
          loading="lazy"
          draggable="false"
        />
        <div class="hp-bar-wrapper">
          <div
            class="hp-bar"
            [style.width.%]="hpPercent(p)"
            [style.background-color]="hpColor(p)"
          ></div>
        </div>
        <span class="hp-text">{{ p.currentHp }}/{{ p.maxHp }} HP</span>

        @if (p.statusConditions.length > 0) {
          <div class="status-badges">
            @for (s of p.statusConditions; track s) {
              <span
                class="status-badge"
                [style.background-color]="statusColor(s)"
                [title]="s"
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

        @if (p.ex) { <span class="badge-ex">EX</span> }
        @if (p.mega) { <span class="badge-mega">M</span> }
      </div>
    } @else {
      <div class="pokemon-zone pokemon-zone--empty">
        <span class="empty-label">{{ emptyLabel() }}</span>
      </div>
    }
  `,
  styles: [`
    .pokemon-zone {
      width: 100px;
      min-height: 140px;
      border: 2px solid #374151;
      border-radius: 0.5rem;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 0.25rem;
      cursor: pointer;
      position: relative;
      background: #1f2937;
      transition: border-color 0.15s;
    }
    .pokemon-zone.selected { border-color: #3b82f6; }
    .pokemon-zone--empty { justify-content: center; border-style: dashed; cursor: default; }
    .empty-label { color: #6b7280; font-size: 0.75rem; }
    .card-img { width: 88px; height: auto; border-radius: 0.25rem; }
    .hp-bar-wrapper { width: 88px; height: 6px; background: #374151; border-radius: 3px; margin-top: 4px; }
    .hp-bar { height: 100%; border-radius: 3px; transition: width 0.3s; }
    .hp-text { font-size: 0.65rem; color: #d1d5db; margin-top: 2px; }
    .status-badges { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 3px; }
    .status-badge { font-size: 0.6rem; padding: 1px 4px; border-radius: 3px; color: white; font-weight: 700; }
    .energies { display: flex; flex-wrap: wrap; gap: 2px; margin-top: 3px; }
    .energy-icon { width: 14px; height: 14px; background: #374151; border-radius: 50%;
      font-size: 0.55rem; display: flex; align-items: center; justify-content: center; color: #fff; }
    .badge-ex { position: absolute; top: 2px; right: 2px; background: #f59e0b; color: #000;
      font-size: 0.55rem; font-weight: 700; padding: 1px 3px; border-radius: 2px; }
    .badge-mega { position: absolute; top: 2px; left: 2px; background: #8b5cf6; color: #fff;
      font-size: 0.55rem; font-weight: 700; padding: 1px 3px; border-radius: 2px; }
  `],
  host: { class: 'block' },
})
export class PokemonZoneComponent {
  readonly pokemon = input<InPlayPokemonDTO | null>(null);
  readonly selected = input<boolean>(false);
  readonly emptyLabel = input<string>('Empty');

  readonly select = output<InPlayPokemonDTO>();

  cardImageUrl(cardId: string): string {
    return `/api/cards/${cardId}/image/small`;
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
