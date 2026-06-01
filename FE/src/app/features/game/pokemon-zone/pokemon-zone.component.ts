import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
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
  templateUrl: './pokemon-zone.component.html',
  styleUrl: './pokemon-zone.component.css',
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
