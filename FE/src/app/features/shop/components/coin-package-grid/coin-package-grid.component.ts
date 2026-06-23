import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CoinPackage } from '../../../../shared/models/shop.models';
import { CoinPackageCardComponent } from '../coin-package-card/coin-package-card.component';
import { CoinsFormatPipe } from '../../pipes/coins-format.pipe';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';
import { CoinIconComponent } from '../coin-icon/coin-icon.component';

@Component({
  selector: 'app-coin-package-grid',
  standalone: true,
  imports: [CoinPackageCardComponent, CoinsFormatPipe, TranslatePipe, NgIconComponent, CoinIconComponent],
  templateUrl: './coin-package-grid.component.html',
  styleUrl: './coin-package-grid.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoinPackageGridComponent {
  private readonly translate = inject(TranslateService);

  readonly howItWorksSteps: { icon: string; labelKey: string }[] = [
    { icon: 'lucideBoxes',         labelKey: 'SHOP.COIN_GRID.STEP_1' },
    { icon: 'heroCreditCard',      labelKey: 'SHOP.COIN_GRID.STEP_2' },
    { icon: 'heroArrowTrendingUp', labelKey: 'SHOP.COIN_GRID.STEP_3' },
  ];

  readonly packages = input.required<CoinPackage[]>();
  readonly loading = input<boolean>(false);
  readonly purchasingId = input<string | null>(null);
  readonly balance = input<number>(0);

  readonly purchase = output<CoinPackage>();

  readonly basePricePerThousand = computed(() => {
    const packs = this.packages();
    if (!packs.length) return null;
    let min = Infinity;
    for (const p of packs) {
      const perK = p.priceArs / (p.coins / 1000);
      if (perK > 0 && perK < min) min = perK;
    }
    if (!isFinite(min)) return null;
    return min.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });

  isLoading(pkg: CoinPackage): boolean {
    return this.purchasingId() === pkg.id;
  }

  getBadge(pkg: CoinPackage): string | null {
    const coins = pkg.coins;
    if (coins >= 50000) return this.translate.instant('SHOP.COIN_GRID.BEST_VALUE');
    if (coins >= 5000 && coins < 25000) return this.translate.instant('SHOP.COIN_GRID.MOST_POPULAR');
    return null;
  }

  isFeatured(pkg: CoinPackage): boolean {
    return pkg.coins >= 50000;
  }

  onPurchase(pkg: CoinPackage): void {
    this.purchase.emit(pkg);
  }
}
