import { ChangeDetectionStrategy, Component, input, OnDestroy, OnInit, output, signal } from '@angular/core';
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
export class PackCarouselComponent implements OnInit, OnDestroy {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  private readonly themeService: ShopThemeService;
  private autoRotateInterval: ReturnType<typeof setInterval> | null = null;

  readonly activeIndex = signal(0);
  readonly maxCarouselPacks = 6;

  constructor(themeService: ShopThemeService) {
    this.themeService = themeService;
  }

  ngOnInit(): void {
    this.startAutoRotate();
  }

  ngOnDestroy(): void {
    this.stopAutoRotate();
  }

  get visiblePacks(): BoosterPack[] {
    return this.packs().slice(0, this.maxCarouselPacks);
  }

  getTheme(pack: BoosterPack, index: number): PackTheme {
    return this.themeService.getTheme(pack, index);
  }

  getCardStyle(index: number): Record<string, string> {
    const count = this.visiblePacks.length;
    const offset = index - this.activeIndex();
    const absOffset = Math.abs(offset);
    
    // Snap style: more dramatic differences between active and inactive
    const translateX = offset * 240;
    const translateZ = absOffset === 0 ? 180 : absOffset === 1 ? 60 : 0;
    const rotateY = offset * -25;
    const opacity = absOffset === 0 ? '1' : absOffset === 1 ? '0.5' : '0.25';
    const scale = absOffset === 0 ? '1.25' : absOffset === 1 ? '0.85' : '0.7';

    return {
      transform: `translateX(${translateX}px) translateZ(${translateZ}px) rotateY(${rotateY}deg) scale(${scale})`,
      opacity,
      'z-index': String(10 - absOffset),
    };
  }

  onBuyPack(pack: BoosterPack): void {
    if (!this.disabled()) {
      this.buyPack.emit(pack);
    }
  }

  selectPack(index: number): void {
    this.activeIndex.set(index);
    this.resetAutoRotate();
  }

  prev(): void {
    const count = this.visiblePacks.length;
    this.activeIndex.update(i => (i - 1 + count) % count);
    this.resetAutoRotate();
  }

  next(): void {
    const count = this.visiblePacks.length;
    this.activeIndex.update(i => (i + 1) % count);
    this.resetAutoRotate();
  }

  private startAutoRotate(): void {
    this.stopAutoRotate();
    this.autoRotateInterval = setInterval(() => {
      this.next();
    }, 2500);
  }

  private stopAutoRotate(): void {
    if (this.autoRotateInterval) {
      clearInterval(this.autoRotateInterval);
      this.autoRotateInterval = null;
    }
  }

  private resetAutoRotate(): void {
    this.stopAutoRotate();
    this.startAutoRotate();
  }
}
