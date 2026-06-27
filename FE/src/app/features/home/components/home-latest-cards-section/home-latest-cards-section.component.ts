import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService } from '../../../../features/shop/services/shop-theme.service';
import { PackCardComponent } from '../../../../features/shop/components/pack-card/pack-card.component';

const FEATURED_PACK: BoosterPack = {
  id: 1,
  name: 'Sobre Base XY1',
  description: '5 cartas del set XY1',
  priceCoins: 500,
  cardsPerPack: 5,
};

@Component({
  selector: 'app-home-latest-cards-section',
  imports: [PackCardComponent, RouterLink, NgIconComponent, TranslatePipe],
  templateUrl: './home-latest-cards-section.component.html',
  styleUrl: './home-latest-cards-section.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'home-latest-cards-section' },
})
export class HomeLatestCardsSectionComponent {
  private readonly shopTheme = inject(ShopThemeService);

  readonly pack = FEATURED_PACK;
  readonly packTheme = this.shopTheme.getTheme(FEATURED_PACK, 0);
}
