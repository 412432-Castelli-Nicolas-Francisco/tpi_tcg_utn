import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { PackTheme } from '../../services/shop-theme.service';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { CoinIconComponent } from '../coin-icon/coin-icon.component';
import { AudioService } from '../../../../shared/services/audio.service';

const PACK_DESC_KEYS: Record<string, string> = {
  'XY1 Basic Pack': 'SHOP.PACK_DESC.XY1_BASIC',
  'XY1 Holo Pack': 'SHOP.PACK_DESC.XY1_HOLO',
  'XY1 EX Pack': 'SHOP.PACK_DESC.XY1_EX',
};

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
  imports: [TranslatePipe, NgIconComponent, CoinIconComponent],
  templateUrl: './pack-card.component.html',
  styleUrl: './pack-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCardComponent {
  private readonly audioService = inject(AudioService);

  readonly pack = input.required<BoosterPack>();
  readonly theme = input.required<PackTheme>();
  readonly index = input<number>(0);
  readonly disabled = input<boolean>(false);
  readonly variant = input<PackVariant>('elemental');
  readonly compact = input<boolean>(false);
  readonly large = input<boolean>(false);
  readonly showBadges = input<boolean>(true);

  readonly buy = output<BoosterPack>();

  readonly descriptionKey = computed<string | null>(() => {
    const pack = this.pack();
    if (pack.elementType) return 'SHOP.PACK_DESC.ELEMENTAL';
    return PACK_DESC_KEYS[pack.name] ?? null;
  });

  readonly descriptionParams = computed<Record<string, unknown>>(() => {
    const pack = this.pack();
    if (pack.elementType) {
      return { count: pack.cardsPerPack, type: pack.elementType };
    }
    return {};
  });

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
      this.audioService.playSfx('/audio/buy_sound.mp3');
      this.buy.emit(this.pack());
    }
  }
}
