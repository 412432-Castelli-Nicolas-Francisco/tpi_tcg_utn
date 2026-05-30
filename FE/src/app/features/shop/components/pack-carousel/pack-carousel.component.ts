import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { PackCardComponent } from '../pack-card/pack-card.component';

@Component({
  selector: 'app-pack-carousel',
  standalone: true,
  imports: [PackCardComponent],
  templateUrl: './pack-carousel.component.html',
  styleUrl: './pack-carousel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCarouselComponent {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  constructor(private readonly themeService: ShopThemeService) {}

  getTheme(pack: BoosterPack, index: number): PackTheme {
    return this.themeService.getTheme(pack, index);
  }

  onBuyPack(pack: BoosterPack): void {
    this.buyPack.emit(pack);
  }
}
