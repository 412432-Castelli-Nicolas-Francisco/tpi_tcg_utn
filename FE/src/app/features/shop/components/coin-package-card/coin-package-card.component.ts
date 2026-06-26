import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { CoinPackage } from '../../../../shared/models/shop.models';
import { ArsCurrencyPipe } from '../../pipes/ars-currency.pipe';
import { CoinsFormatPipe } from '../../pipes/coins-format.pipe';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { CoinIconComponent } from '../coin-icon/coin-icon.component';
import { AudioService } from '../../../../shared/services/audio.service';

type CoinTier = 'bronze' | 'silver' | 'platinum';

@Component({
  selector: 'app-coin-package-card',
  standalone: true,
  imports: [ArsCurrencyPipe, CoinsFormatPipe, NgIconComponent, TranslatePipe, CoinIconComponent],
  templateUrl: './coin-package-card.component.html',
  styleUrl: './coin-package-card.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CoinPackageCardComponent {
  private readonly audioService = inject(AudioService);

  readonly pkg = input.required<CoinPackage>();
  readonly loading = input<boolean>(false);
  readonly badge = input<string | null>(null);
  readonly showBreakdown = input<boolean>(false);
  readonly featured = input<boolean>(false);
  readonly basePricePerThousand = input<string | null>(null);

  readonly purchase = output<CoinPackage>();

  readonly tier = computed<CoinTier>(() => {
    const coins = this.pkg().coins;
    if (coins >= 25000) return 'platinum';
    if (coins >= 5000) return 'silver';
    return 'bronze';
  });

  readonly extraPercent = computed<number | null>(() => {
    const coins = this.pkg().coins;
    if (coins >= 50000) return 30;
    if (coins >= 25000) return 20;
    if (coins >= 12500) return 10;
    return null;
  });

  readonly totalCoinsWithBonus = computed(() => {
    const pct = this.extraPercent();
    const base = this.pkg().coins;
    if (!pct) return base;
    return Math.round(base * (1 + pct / 100));
  });

  readonly bonusCoins = computed(() => {
    const pct = this.extraPercent();
    const base = this.pkg().coins;
    if (!pct) return 0;
    return Math.round(base * (pct / 100));
  });

  readonly pricePerThousand = computed(() => {
    const price = this.pkg().priceArs;
    const total = this.totalCoinsWithBonus();
    if (!total) return '0,00';
    const perK = (price / (total / 1000));
    return perK.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });

  readonly tierColorLight = computed(() => {
    const t = this.tier();
    if (t === 'platinum') return '#e8c547';
    if (t === 'silver') return '#e0e0e0';
    return '#cd7f32';
  });

  readonly tierColorDark = computed(() => {
    const t = this.tier();
    if (t === 'platinum') return '#7c3aed';
    if (t === 'silver') return '#808080';
    return '#8b4513';
  });

  readonly tierStrokeColor = computed(() => {
    const t = this.tier();
    if (t === 'platinum') return 'rgba(232,197,71,0.5)';
    if (t === 'silver') return 'rgba(192,192,192,0.5)';
    return 'rgba(139,90,43,0.5)';
  });

  readonly badgeIcon = computed<string | null>(() => {
    if (this.tier() === 'platinum') return 'heroSparkles';
    if (this.tier() === 'silver') return 'heroFire';
    return null;
  });

  readonly platinumOldPriceArs = 130;

  readonly savingsPercent = computed(() => {
    const base = this.basePricePerThousand();
    const mine = this.pricePerThousand();
    if (!base || !mine) return null;
    const baseNum = parseFloat(base.replace(/,/g, ''));
    const mineNum = parseFloat(mine.replace(/,/g, ''));
    if (isNaN(baseNum) || isNaN(mineNum) || baseNum <= 0 || mineNum <= 0 || mineNum >= baseNum) return null;
    return Math.round(((baseNum - mineNum) / baseNum) * 100);
  });

  onPurchase(): void {
    if (!this.loading()) {
      this.audioService.playSfx('/audio/mercadopago-sfx.mp3');
      this.purchase.emit(this.pkg());
    }
  }
}
