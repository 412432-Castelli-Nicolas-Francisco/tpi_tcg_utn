import {
  AfterViewChecked,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  OnDestroy,
  output,
  signal,
} from '@angular/core';
import { gsap } from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { BoosterPack } from '../../../../shared/models/shop.models';
import { ShopThemeService, PackTheme } from '../../services/shop-theme.service';
import { PackCardComponent } from '../pack-card/pack-card.component';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

gsap.registerPlugin(Draggable);

const SPACING = 0.1;
const AUTO_ROTATE_MS = 2500;

@Component({
  selector: 'app-pack-carousel',
  standalone: true,
  imports: [NgIconComponent, PackCardComponent, TranslatePipe],
  templateUrl: './pack-carousel.component.html',
  styleUrl: './pack-carousel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PackCarouselComponent implements AfterViewChecked, OnDestroy {
  readonly packs = input.required<BoosterPack[]>();
  readonly loading = input<boolean>(false);
  readonly disabled = input<boolean>(false);

  readonly buyPack = output<BoosterPack>();

  private readonly themeService: ShopThemeService;
  private readonly el: ElementRef<HTMLElement>;

  readonly activeIndex = signal(0);
  readonly maxCarouselItems = 5;

  // All packs with images — drives the dots.
  get visiblePacks(): BoosterPack[] {
    return this.packs().filter((pack, i) => !!this.themeService.getTheme(pack, i).imageUrl);
  }

  private static readonly FEATURED_ELEMENT_TYPES = ['Water', 'Grass', 'Fire'];
  private static readonly FEATURED_CLASSIC_COUNT = 2;

  // Subset that actually cycles in the GSAP loop:
  // first N classic packs (XY1) + the featured elemental types, in that order.
  private get carouselPacks(): BoosterPack[] {
    const all = this.visiblePacks;
    const classic = all
      .filter(p => !p.elementType)
      .slice(0, PackCarouselComponent.FEATURED_CLASSIC_COUNT);
    const elemental = PackCarouselComponent.FEATURED_ELEMENT_TYPES
      .map(type => all.find(p => p.elementType === type))
      .filter((p): p is BoosterPack => !!p);
    return [...classic, ...elemental].slice(0, this.maxCarouselItems);
  }

  // buildSeamlessLoop needs items.length > 15 (with spacing=0.1) for positive segment durations.
  // We repeat packs until we reach that threshold, mirroring the CodePen pattern (14 li for 7 images).
  private get loopCopies(): number {
    return Math.max(1, Math.ceil(16 / this.carouselPacks.length));
  }

  get repeatedPacks(): BoosterPack[] {
    const packs = this.carouselPacks;
    return Array.from({ length: packs.length * this.loopCopies }, (_, i) => packs[i % packs.length]);
  }

  packIndex(i: number): number {
    return i % this.carouselPacks.length;
  }

  private gsapInitialized = false;
  private seamlessLoop: gsap.core.Timeline | null = null;
  private scrub: gsap.core.Tween | null = null;
  private draggableInstance: Draggable | null = null;
  private autoRotateInterval: ReturnType<typeof setInterval> | null = null;
  private readonly playhead = { offset: 0 };
  private snapTime!: (n: number) => number;
  private wrapTime!: (n: number) => number;
  private stepCount = 0;

  constructor(themeService: ShopThemeService, el: ElementRef<HTMLElement>) {
    this.themeService = themeService;
    this.el = el;
  }

  get visiblePacks(): BoosterPack[] {
    return this.packs().filter((pack, i) => !!this.themeService.getTheme(pack, i).imageUrl);
  }

  getTheme(pack: BoosterPack, index: number): PackTheme {
    return this.themeService.getTheme(pack, index);
  }

  ngAfterViewChecked(): void {
    if (this.gsapInitialized || this.loading() || this.visiblePacks.length === 0) return;
    const cards = this.el.nativeElement.querySelectorAll<HTMLElement>('.cards li');
    if (!cards.length) return;
    this.gsapInitialized = true;
    this.initGsap(Array.from(cards));
  }

  ngOnDestroy(): void {
    this.stopAutoRotate();
    this.seamlessLoop?.kill();
    this.scrub?.kill();
    this.draggableInstance?.kill();
    gsap.killTweensOf(this.playhead);
  }

  prev(): void {
    this.stepCount--;
    this.goToOffset(this.stepCount * SPACING);
    this.updateActiveIndex();
    this.resetAutoRotate();
  }

  next(): void {
    this.stepCount++;
    this.goToOffset(this.stepCount * SPACING);
    this.updateActiveIndex();
    this.resetAutoRotate();
  }

  selectPack(index: number): void {
    const count = this.carouselPacks.length;
    const target = Math.min(index, count - 1);
    const current = ((this.stepCount % count) + count) % count;
    let diff = target - current;
    if (diff > count / 2) diff -= count;
    if (diff < -count / 2) diff += count;
    this.stepCount += diff;
    this.goToOffset(this.stepCount * SPACING);
    this.updateActiveIndex();
    this.resetAutoRotate();
  }

  onBuyPack(pack: BoosterPack): void {
    if (!this.disabled()) {
      this.buyPack.emit(pack);
    }
  }

  private initGsap(cardEls: HTMLElement[]): void {
    gsap.set(cardEls, { xPercent: 400, opacity: 0, scale: 0 });

    const animateFunc = (el: Element): gsap.core.Timeline => {
      const tl = gsap.timeline();
      tl.fromTo(
        el,
        { scale: 0, opacity: 0 },
        { scale: 1, opacity: 1, zIndex: 100, duration: 0.5, yoyo: true, repeat: 1, ease: 'power1.in', immediateRender: false }
      ).fromTo(
        el,
        { xPercent: 400 },
        { xPercent: -400, duration: 1, ease: 'none', immediateRender: false },
        0
      );
      return tl;
    };

    this.seamlessLoop = this.buildSeamlessLoop(cardEls, SPACING, animateFunc);
    this.snapTime = gsap.utils.snap(SPACING);
    this.wrapTime = gsap.utils.wrap(0, this.seamlessLoop.duration());

    this.scrub = gsap.to(this.playhead, {
      offset: 0,
      onUpdate: () => {
        this.seamlessLoop!.time(this.wrapTime(this.playhead.offset));
      },
      duration: 0.5,
      ease: 'power3',
      paused: true,
    });

    let dragStartOffset = 0;
    const dragProxyEl = this.el.nativeElement.querySelector<HTMLElement>('.drag-proxy')!;
    const cardsEl = this.el.nativeElement.querySelector<HTMLElement>('.cards')!;

    const instances = Draggable.create(dragProxyEl, {
      type: 'x',
      trigger: cardsEl,
      onPress: () => {
        dragStartOffset = this.playhead.offset;
        this.stopAutoRotate();
      },
      onDrag: () => {
        if (!this.draggableInstance || !this.scrub) return;
        const delta = (this.draggableInstance.startX - this.draggableInstance.x) * 0.001;
        (this.scrub.vars as { offset: number }).offset = dragStartOffset + delta;
        this.scrub.invalidate().restart();
      },
      onDragEnd: () => {
        const finalOffset = (this.scrub?.vars as { offset: number })?.offset ?? 0;
        this.stepCount = Math.round(finalOffset / SPACING);
        this.goToOffset(this.stepCount * SPACING);
        this.updateActiveIndex();
        this.startAutoRotate();
      },
    });
    this.draggableInstance = instances[0];

    this.startAutoRotate();
  }

  private goToOffset(offset: number): void {
    if (!this.scrub) return;
    const snapped = this.snapTime(offset);
    (this.scrub.vars as { offset: number }).offset = snapped;
    this.scrub.invalidate().restart();
  }

  private updateActiveIndex(): void {
    const count = this.carouselPacks.length;
    this.activeIndex.set(((this.stepCount % count) + count) % count);
  }

  private startAutoRotate(): void {
    this.stopAutoRotate();
    this.autoRotateInterval = setInterval(() => this.next(), AUTO_ROTATE_MS);
  }

  private stopAutoRotate(): void {
    if (this.autoRotateInterval !== null) {
      clearInterval(this.autoRotateInterval);
      this.autoRotateInterval = null;
    }
  }

  private resetAutoRotate(): void {
    this.stopAutoRotate();
    this.startAutoRotate();
  }

  private buildSeamlessLoop(
    items: HTMLElement[],
    spacing: number,
    animateFunc: (el: Element) => gsap.core.Timeline
  ): gsap.core.Timeline {
    const overlap = Math.ceil(1 / spacing);
    const startTime = items.length * spacing + 0.5;
    const loopTime = (items.length + overlap) * spacing + 1;
    const rawSequence = gsap.timeline({ paused: true });
    const seamlessLoop = gsap.timeline({
      paused: true,
      repeat: -1,
      onRepeat() {
        // workaround for rare edge case bug fixed in GSAP 3.6.1
        const self = this as any;
        if (self._time === self._dur) self._tTime += self._dur - 0.01;
      },
    });

    const total = items.length + overlap * 2;
    for (let i = 0; i < total; i++) {
      rawSequence.add(animateFunc(items[i % items.length]), i * spacing);
    }

    rawSequence.time(startTime);
    seamlessLoop
      .to(rawSequence, { time: loopTime, duration: loopTime - startTime, ease: 'none' })
      .fromTo(
        rawSequence,
        { time: overlap * spacing + 1 },
        { time: startTime, duration: startTime - (overlap * spacing + 1), immediateRender: false, ease: 'none' }
      );

    return seamlessLoop;
  }
}
