import { ChangeDetectionStrategy, Component, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-shop-hero-banner',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './shop-hero-banner.component.html',
  styleUrl: './shop-hero-banner.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopHeroBannerComponent {
  readonly browsePacks = output<void>();

  onBrowsePacks(): void {
    this.browsePacks.emit();
  }
}
