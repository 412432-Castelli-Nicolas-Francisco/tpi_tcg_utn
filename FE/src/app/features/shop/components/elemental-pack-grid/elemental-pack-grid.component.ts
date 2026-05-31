import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { PackCardComponent } from '../pack-card/pack-card.component';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';

@Component({
  selector: 'app-elemental-pack-grid',
  standalone: true,
  imports: [PackCardComponent],
  templateUrl: './elemental-pack-grid.component.html',
  styleUrl: './elemental-pack-grid.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElementalPackGridComponent {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  constructor(private readonly themeService: ShopThemeService) {}

  getTheme(pack: BoosterPack, index: number): PackTheme {
    return this.themeService.getTheme(pack, index);
  }
}
