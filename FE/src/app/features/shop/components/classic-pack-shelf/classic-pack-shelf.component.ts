import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { PackCardComponent } from '../pack-card/pack-card.component';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';

@Component({
  selector: 'app-classic-pack-shelf',
  standalone: true,
  imports: [PackCardComponent],
  templateUrl: './classic-pack-shelf.component.html',
  styleUrl: './classic-pack-shelf.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClassicPackShelfComponent {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  constructor(private readonly themeService: ShopThemeService) {}

  getTheme(pack: BoosterPack, index: number): PackTheme {
    return this.themeService.getTheme(pack, index);
  }
}
