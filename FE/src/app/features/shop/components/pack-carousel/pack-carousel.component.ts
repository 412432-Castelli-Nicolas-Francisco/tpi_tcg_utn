import { ChangeDetectionStrategy, Component, input, OnDestroy, OnInit, output, signal } from '@angular/core';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { PackCardComponent } from '../pack-card/pack-card.component';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-pack-carousel',
  standalone: true,
  imports: [NgIconComponent, PackCardComponent, TranslatePipe],
  templateUrl: './pack-carousel.component.html',
  styleUrl: './pack-carousel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCarouselComponent implements OnInit, OnDestroy {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  private readonly themeService: ShopThemeService;
  private autoRotateInterval: ReturnType<typeof setInterval> | null = null;
  private readonly mq1440 = window.matchMedia('(min-width: 1440px)');
  private readonly mq1024 = window.matchMedia('(min-width: 1024px)');

  readonly activeIndex = signal(0);
  readonly maxCarouselPacks = 6;
  readonly cardWidth = signal(115);

  constructor(themeService: ShopThemeService) {
    this.themeService = themeService;
  }

  ngOnInit(): void {
    this.startAutoRotate();
    this.updateCardWidth();
    this.mq1024.addEventListener('change', this.updateCardWidth);
    this.mq1440.addEventListener('change', this.updateCardWidth);
  }

  ngOnDestroy(): void {
    this.stopAutoRotate();
    this.mq1024.removeEventListener('change', this.updateCardWidth);
    this.mq1440.removeEventListener('change', this.updateCardWidth);
  }

  private updateCardWidth = (): void => {
    if (this.mq1440.matches) this.cardWidth.set(150);
    else if (this.mq1024.matches) this.cardWidth.set(130);
    else this.cardWidth.set(115);
  };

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
    const cw = this.cardWidth();

    const translateX = offset * cw;
    const translateZ = absOffset === 0 ? 60 : absOffset === 1 ? 20 : 0;
    const rotateY = offset * -25;
    const opacity = absOffset === 0 ? '1' : absOffset === 1 ? '0.5' : '0.25';
    const scale = absOffset === 0 ? '1.0' : absOffset === 1 ? '0.8' : '0.65';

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
