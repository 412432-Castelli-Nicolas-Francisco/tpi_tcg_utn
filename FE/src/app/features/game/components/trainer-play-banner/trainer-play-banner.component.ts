import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { gsap } from 'gsap';
import { Card } from '../../../../shared/models/card.models';
import { CardService } from '../../../../shared/services/card.service';

/**
 * Brief centered overlay that announces a Supporter play. Mounted by
 * TrainerPlayOverlayService — plays its timeline (entrance, hold, exit) then
 * emits `done` so the service moves on / clears the signal.
 *
 * Items are deliberately NOT animated through here (they fire too frequently
 * in a single turn to be worth a 1.3s overlay each). Supporters are once per
 * turn and high-impact, so the ceremony fits.
 */
@Component({
  selector: 'app-trainer-play-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #backdrop class="tpb-backdrop">
      <div #box class="tpb-box">
        <div class="tpb-eyebrow">{{ side() === 'me' ? 'You played' : 'Opponent played' }}</div>
        <div #imgWrap class="tpb-img-wrap">
          @if (card(); as c) {
            <img
              class="tpb-img"
              [src]="imageUrl(c)"
              [alt]="c.name"
              (error)="onImgError()"
              draggable="false"
            />
          } @else {
            <div class="tpb-img-placeholder"></div>
          }
        </div>
        <div #label class="tpb-label">
          <span class="tpb-used">USED</span>
          @if (card(); as c) {
            <span class="tpb-name">{{ c.name }}</span>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .tpb-backdrop {
      position: fixed;
      inset: 0;
      background: radial-gradient(circle at center, rgba(15, 18, 36, 0.55) 0%, rgba(0, 0, 0, 0.78) 75%);
      z-index: 240;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      backdrop-filter: blur(2.5px);
    }

    .tpb-box {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.85rem;
      transform-origin: center center;
    }

    .tpb-eyebrow {
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 0.78rem;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: rgba(255, 255, 255, 0.72);
      text-shadow: 0 0 8px rgba(0, 0, 0, 0.6);
    }

    .tpb-img-wrap {
      position: relative;
      width: clamp(220px, 26vw, 320px);
      aspect-ratio: 2.5 / 3.5;
      border-radius: 14px;
      overflow: hidden;
      border: 2px solid #f5c84a;
      box-shadow:
        0 0 0 1px rgba(245, 200, 74, 0.4) inset,
        0 0 36px rgba(245, 200, 74, 0.55),
        0 0 80px rgba(245, 200, 74, 0.28),
        0 22px 60px rgba(0, 0, 0, 0.7);
    }

    .tpb-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
    }
    .tpb-img-placeholder {
      width: 100%;
      height: 100%;
      background: linear-gradient(180deg, rgba(40, 44, 70, .8), rgba(15, 18, 36, .9));
    }

    .tpb-label {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: 0.4rem 1rem;
      border-radius: 999px;
      background: rgba(8, 13, 28, 0.92);
      border: 1px solid rgba(245, 200, 74, 0.55);
      box-shadow: 0 0 18px rgba(245, 200, 74, 0.35);
    }
    .tpb-used {
      font-family: 'Cinzel', 'Georgia', serif;
      font-weight: 900;
      font-size: 0.95rem;
      letter-spacing: 3px;
      color: #f5c84a;
      text-shadow: 0 0 8px rgba(245, 200, 74, 0.7);
    }
    .tpb-name {
      font-family: 'Inter', system-ui, sans-serif;
      font-weight: 700;
      font-size: 0.9rem;
      color: #fef3c7;
      max-width: 240px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
  `],
  host: { class: 'block' },
})
export class TrainerPlayBannerComponent implements OnInit, OnDestroy {
  readonly cardId = input.required<string>();
  readonly side = input.required<'me' | 'opponent'>();
  readonly done = output<void>();

  @ViewChild('backdrop', { static: true }) backdrop!: ElementRef<HTMLElement>;
  @ViewChild('box', { static: true }) box!: ElementRef<HTMLElement>;
  @ViewChild('imgWrap', { static: true }) imgWrap!: ElementRef<HTMLElement>;
  @ViewChild('label', { static: true }) label!: ElementRef<HTMLElement>;

  private readonly cardService = inject(CardService);

  readonly card = signal<Card | null>(null);
  private imgError = false;
  private tl?: gsap.core.Timeline;
  private emitted = false;
  private fetchSub?: { unsubscribe(): void };

  constructor() {
    effect((onCleanup) => {
      const id = this.cardId();
      this.card.set(null);
      this.imgError = false;
      const sub = this.cardService.getCardById(id).subscribe({
        next: (c) => this.card.set(c),
        error: () => this.card.set(null),
      });
      this.fetchSub = sub;
      onCleanup(() => sub.unsubscribe());
    });
  }

  ngOnInit(): void {
    const tl = gsap.timeline({
      onComplete: () => this.emit(),
      onInterrupt: () => this.emit(),
    });

    tl.fromTo(
      this.backdrop.nativeElement,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.18, ease: 'sine.out' },
    )
      .fromTo(
        this.imgWrap.nativeElement,
        { scale: 0.5, autoAlpha: 0, rotation: -8, y: 30 },
        { scale: 1, autoAlpha: 1, rotation: 0, y: 0, duration: 0.5, ease: 'back.out(2)' },
        '-=0.05',
      )
      .fromTo(
        this.label.nativeElement,
        { autoAlpha: 0, y: 10, scale: 0.9 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.28, ease: 'back.out(2)' },
        '-=0.22',
      )
      // Subtle "settle" wobble
      .to(this.imgWrap.nativeElement, {
        rotation: 1.5,
        yoyo: true,
        repeat: 3,
        duration: 0.08,
        ease: 'sine.inOut',
      })
      // Hold
      .to({}, { duration: 1.4 })
      // Exit
      .to(this.backdrop.nativeElement, { autoAlpha: 0, duration: 0.28, ease: 'sine.in' })
      .to(
        this.imgWrap.nativeElement,
        { scale: 0.85, y: -14, autoAlpha: 0, rotation: 4, duration: 0.3, ease: 'power2.in' },
        '<',
      )
      .to(this.label.nativeElement, { autoAlpha: 0, y: 6, duration: 0.22, ease: 'sine.in' }, '<');

    this.tl = tl;
  }

  ngOnDestroy(): void {
    this.tl?.kill();
    this.fetchSub?.unsubscribe();
    this.emit();
  }

  imageUrl(c: Card): string {
    if (this.imgError) return `/api/cards/${c.id}/image/small`;
    return c.imageLargeUrl ?? c.imageSmallUrl ?? `/api/cards/${c.id}/image/large`;
  }

  onImgError(): void {
    this.imgError = true;
  }

  private emit(): void {
    if (this.emitted) return;
    this.emitted = true;
    this.done.emit();
  }
}
