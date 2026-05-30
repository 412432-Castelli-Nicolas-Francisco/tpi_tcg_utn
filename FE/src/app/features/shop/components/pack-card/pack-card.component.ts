import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';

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

  readonly buy = output<BoosterPack>();

  get normalizedBorderColor(): string {
    return this.theme().packColors.border.replace(/[\d.]+\)$/, '0.25)');
  }

  onBuy(): void {
    if (!this.disabled()) {
      this.buy.emit(this.pack());
    }
  }
}
