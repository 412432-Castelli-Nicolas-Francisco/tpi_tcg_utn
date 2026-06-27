import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { TranslatePipe } from '@ngx-translate/core';
import { CoinIconComponent } from '../coin-icon/coin-icon.component';
import { AudioService } from '../../../../shared/services/audio.service';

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
  private readonly audioService = inject(AudioService);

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
    this.audioService.playSfx('/audio/button-click.m4a');
    this.selectedQuantity.update(q => Math.max(this.minQuantity, q - 1));
  }

  increment(): void {
    if (this.purchasing()) return;
    this.audioService.playSfx('/audio/add_pack.mp3');
    this.selectedQuantity.update(q => Math.min(this.maxQuantity, q + 1));
  }

  onConfirm(): void {
    if (this.canAfford() && !this.purchasing()) {
      this.audioService.playSfx('/audio/buy_sound.mp3');
      this.confirm.emit(this.selectedQuantity());
    }
  }

  onCancel(): void {
    if (this.purchasing() || this.closing()) return;
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.closing.set(true);
    setTimeout(() => this.cancel.emit(), 400);
  }
}
