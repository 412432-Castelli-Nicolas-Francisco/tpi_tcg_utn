import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RarityService } from '../../services/rarity.service';
import { TranslatePipe } from '@ngx-translate/core';

export interface SummaryCard {
  id: string; name: string; emoji: string; rarity: string;
  hp: string | number; isNew: boolean; imageUrl: string;
}

export interface GroupedSummaryCard extends SummaryCard {
  /** Cuántas copias de esta carta salieron. */
  count: number;
}

@Component({
  selector: 'app-pack-summary',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './pack-summary.component.html',
  styleUrl: './pack-summary.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackSummaryComponent {
  readonly cards = input.required<SummaryCard[]>();
  readonly packName = input.required<string>();
  /** Resumen individual dentro de una secuencia: muestra un único botón "Continuar". */
  readonly continueMode = input<boolean>(false);
  /** Resumen total de todos los sobres: usa el título "Todas tus cartas". */
  readonly isTotal = input<boolean>(false);

  readonly close = output<void>();
  readonly goToCollection = output<void>();
  readonly next = output<void>();

  /** Agrupa copias de la misma carta (por id), preservando el orden de aparición. */
  readonly groupedCards = computed<GroupedSummaryCard[]>(() => {
    const groups = new Map<string, GroupedSummaryCard>();
    for (const card of this.cards()) {
      const existing = groups.get(card.id);
      if (existing) {
        existing.count++;
        existing.isNew = existing.isNew || card.isNew;
      } else {
        groups.set(card.id, { ...card, count: 1 });
      }
    }
    return [...groups.values()];
  });

  constructor(private readonly rarityService: RarityService) {}

  getRarityColor(rarity: string): string {
    return this.rarityService.getColor(rarity);
  }

  getRarityGlow(rarity: string): string {
    return this.rarityService.getGlow(rarity);
  }

  getRarityLabel(rarity: string): string {
    return this.rarityService.getLabel(rarity);
  }

  isHighRarity(rarity: string): boolean {
    return this.rarityService.isHighRarity(rarity);
  }
}
