import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CoinPackage } from '../../../../shared/models/shop.models';
import { ArsCurrencyPipe } from '../../pipes/ars-currency.pipe';
import { CoinsFormatPipe } from '../../pipes/coins-format.pipe';

@Component({
  selector: 'app-coin-package-card',
  standalone: true,
  imports: [ArsCurrencyPipe, CoinsFormatPipe],
  templateUrl: './coin-package-card.component.html',
  styleUrl: './coin-package-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoinPackageCardComponent {
  readonly pkg = input.required<CoinPackage>();
  readonly loading = input<boolean>(false);

  readonly purchase = output<CoinPackage>();

  get coinEmojis(): string {
    const coins = this.pkg().coins;
    if (coins >= 50000) return '👑🪙';
    if (coins >= 25000) return '🏴‍☠️🪙';
    if (coins >= 12500) return '💰🪙';
    if (coins >= 5000) return '🪙🪙';
    return '🪙';
  }

  get extraPercent(): number | null {
    const coins = this.pkg().coins;
    if (coins >= 50000) return 30;
    if (coins >= 25000) return 20;
    if (coins >= 12500) return 10;
    return null;
  }

  onPurchase(): void {
    if (!this.loading()) {
      this.purchase.emit(this.pkg());
    }
  }
}
