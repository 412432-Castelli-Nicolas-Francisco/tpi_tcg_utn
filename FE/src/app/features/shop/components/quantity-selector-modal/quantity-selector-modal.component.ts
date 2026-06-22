import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { TranslatePipe } from '@ngx-translate/core';

export interface QuantityOption {
  value: number;
  label: string;
}

@Component({
  selector: 'app-quantity-selector-modal',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './quantity-selector-modal.component.html',
  styleUrl: './quantity-selector-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onCancel()' },
})
export class QuantitySelectorModalComponent {
  private readonly themeService = inject(ShopThemeService);

  readonly pack = input.required<BoosterPack>();
  readonly balance = input<number>(0);

  readonly theme = computed<PackTheme>(() => this.themeService.getTheme(this.pack(), 0));

  readonly confirm = output<number>();
  readonly cancel = output<void>();

  readonly selectedQuantity = signal<number>(1);

  readonly options: QuantityOption[] = [
    { value: 1, label: '1' },
    { value: 3, label: '3' },
    { value: 5, label: '5' },
    { value: 10, label: '10' },
  ];

  readonly totalCost = computed(() => this.pack().priceCoins * this.selectedQuantity());
  readonly newBalance = computed(() => this.balance() - this.totalCost());
  readonly canAfford = computed(() => this.balance() >= this.totalCost());

  selectQuantity(qty: number): void {
    this.selectedQuantity.set(qty);
  }

  onConfirm(): void {
    if (this.canAfford()) {
      this.confirm.emit(this.selectedQuantity());
    }
  }

  onCancel(): void {
    this.cancel.emit();
  }
}
