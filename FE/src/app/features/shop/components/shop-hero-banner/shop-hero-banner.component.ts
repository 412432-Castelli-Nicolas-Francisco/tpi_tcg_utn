import { ChangeDetectionStrategy, Component, output } from '@angular/core';

@Component({
  selector: 'app-shop-hero-banner',
  standalone: true,
  templateUrl: './shop-hero-banner.component.html',
  styleUrl: './shop-hero-banner.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopHeroBannerComponent {
  readonly browsePacks = output<void>();

  onBrowsePacks(): void {
    this.browsePacks.emit();
  }
}
