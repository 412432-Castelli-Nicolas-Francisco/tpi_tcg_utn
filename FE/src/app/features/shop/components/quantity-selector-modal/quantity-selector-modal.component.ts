import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { TranslatePipe } from '@ngx-translate/core';
import { CoinIconComponent } from '../coin-icon/coin-icon.component';

@Component({
  selector: 'app-quantity-selector-modal',
  standalone: true,
  imports: [TranslatePipe, CoinIconComponent],
  templateUrl: './quantity-selector-modal.component.html',
  styleUrl: './quantity-selector-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onCancel()' },
})
export class QuantitySelectorModalComponent {
  private readonly themeService = inject(ShopThemeService);

  readonly pack = input.required<BoosterPack>();
  readonly balance = input<number>(0);
  readonly purchasing = input<boolean>(false);

  readonly theme = computed<PackTheme>(() => this.themeService.getTheme(this.pack(), 0));

  readonly confirm = output<number>();
  readonly cancel = output<void>();

  readonly minQuantity = 1;
  readonly maxQuantity = 10;
  readonly selectedQuantity = signal<number>(1);
  readonly closing = signal<boolean>(false);

  readonly totalCost = computed(() => this.pack().priceCoins * this.selectedQuantity());
  readonly newBalance = computed(() => this.balance() - this.totalCost());
  readonly canAfford = computed(() => this.balance() >= this.totalCost());

  decrement(): void {
    if (this.purchasing()) return;
    this.selectedQuantity.update(q => Math.max(this.minQuantity, q - 1));
  }

  increment(): void {
    if (this.purchasing()) return;
    this.selectedQuantity.update(q => Math.min(this.maxQuantity, q + 1));
  }

  onConfirm(): void {
    if (this.canAfford() && !this.purchasing()) {
      this.confirm.emit(this.selectedQuantity());
    }
  }

  onCancel(): void {
    if (this.purchasing() || this.closing()) return;
    this.closing.set(true);
    setTimeout(() => this.cancel.emit(), 400);
  }
}
