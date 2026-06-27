import { ChangeDetectionStrategy, Component, inject, input, output } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { PackCardComponent } from '../pack-card/pack-card.component';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { TranslatePipe } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

@Component({
  selector: 'app-elemental-pack-grid',
  standalone: true,
  imports: [PackCardComponent, TranslatePipe, NgIconComponent],
  templateUrl: './elemental-pack-grid.component.html',
  styleUrl: './elemental-pack-grid.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ElementalPackGridComponent {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  private readonly themeService = inject(ShopThemeService);

  getTheme(pack: BoosterPack, index: number): PackTheme {
    return this.themeService.getTheme(pack, index);
  }
}
