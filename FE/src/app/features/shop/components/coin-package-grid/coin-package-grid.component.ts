import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { CoinPackage } from '../../../../shared/models/shop.models';
import { CoinPackageCardComponent } from '../coin-package-card/coin-package-card.component';

@Component({
  selector: 'app-coin-package-grid',
  standalone: true,
  imports: [CoinPackageCardComponent],
  templateUrl: './coin-package-grid.component.html',
  styleUrl: './coin-package-grid.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoinPackageGridComponent {
  readonly packages = input.required<CoinPackage[]>();
  readonly loading = input<boolean>(false);
  readonly purchasingId = input<string | null>(null);

  readonly purchase = output<CoinPackage>();

  isLoading(pkg: CoinPackage): boolean {
    return this.purchasingId() === pkg.id;
  }

  onPurchase(pkg: CoinPackage): void {
    this.purchase.emit(pkg);
  }
}
