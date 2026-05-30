import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RarityService } from '../../services/rarity.service';

export interface SummaryCard {
  id: string; name: string; emoji: string; rarity: string;
  hp: string | number; isNew: boolean; imageUrl: string;
}

@Component({
  selector: 'app-pack-summary',
  standalone: true,
  imports: [],
  templateUrl: './pack-summary.component.html',
  styleUrl: './pack-summary.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackSummaryComponent {
  readonly cards = input.required<SummaryCard[]>();
  readonly packName = input.required<string>();

  readonly close = output<void>();
  readonly goToCollection = output<void>();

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
