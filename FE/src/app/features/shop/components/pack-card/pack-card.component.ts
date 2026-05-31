import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { PackTheme } from '../../services/shop-theme.service';

export type PackVariant = 'classic' | 'elemental';
export type PackRarity = 'common' | 'uncommon' | 'rare';

function detectRarity(packName: string): PackRarity {
  if (packName.includes('EX')) return 'rare';
  if (packName.includes('Holo')) return 'uncommon';
  return 'common';
}

@Component({
  selector: 'app-pack-card',
  standalone: true,
  templateUrl: './pack-card.component.html',
  styleUrl: './pack-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCardComponent {
  readonly pack = input.required<BoosterPack>();
  readonly theme = input.required<PackTheme>();
  readonly index = input<number>(0);
  readonly disabled = input<boolean>(false);
  readonly variant = input<PackVariant>('elemental');
  readonly compact = input<boolean>(false);
  readonly large = input<boolean>(false);

  readonly buy = output<BoosterPack>();

  readonly rarity = computed<PackRarity | null>(() =>
    this.variant() === 'classic' ? detectRarity(this.pack().name) : null
  );

  readonly rarityLabel = computed<string | null>(() => {
    const r = this.rarity();
    if (!r) return null;
    return r.toUpperCase();
  });

  readonly borderWidth = computed<number>(() => {
    if (this.variant() !== 'classic') return 1;
    switch (this.rarity()) {
      case 'rare': return 3;
      case 'uncommon': return 2;
      default: return 1;
    }
  });

  readonly isClassic = computed(() => this.variant() === 'classic');

  get normalizedBorderColor(): string {
    return this.theme().packColors.border.replace(/[\d.]+\)$/, '0.25)');
  }

  onBuy(): void {
    if (!this.disabled()) {
      this.buy.emit(this.pack());
    }
  }
}
