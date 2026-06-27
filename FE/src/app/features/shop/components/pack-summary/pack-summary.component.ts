import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { RarityService } from '../../services/rarity.service';
import { AudioService } from '../../../../shared/services/audio.service';
import { CardDetailComponent } from '../../../pokedex/cards/card-detail/card-detail.component';
import { NgIconComponent } from '@ng-icons/core';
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
  imports: [TranslatePipe, CardDetailComponent, NgIconComponent],
  templateUrl: './pack-summary.component.html',
  styleUrl: './pack-summary.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackSummaryComponent {
  readonly audioService = inject(AudioService);
  readonly cards = input.required<SummaryCard[]>();
  readonly packName = input.required<string>();
  /** Resumen individual dentro de una secuencia: muestra un único botón "Continuar". */
  readonly continueMode = input<boolean>(false);
  /** Resumen total de todos los sobres: usa el título "Todas tus cartas". */
  readonly isTotal = input<boolean>(false);

  readonly close = output<void>();
  readonly goToCollection = output<void>();
  readonly next = output<void>();

  /** Carta abierta en el modal de detalle (spotlight), igual que en collection. */
  readonly spotlightCard = signal<GroupedSummaryCard | null>(null);

  openSpotlight(card: GroupedSummaryCard): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.spotlightCard.set(card);
  }

  closeSpotlight(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.spotlightCard.set(null);
  }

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

  isRareBorder(rarity: string): boolean {
    return rarity === 'Rare Holo EX' || rarity === 'Rare Ultra';
  }
}
