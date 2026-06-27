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
import { TranslateService } from '@ngx-translate/core';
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
        <div class="tpb-content">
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
          @if (card(); as c) {
            @if (c.rules?.length || c.flavorText) {
              <aside #description class="tpb-description" aria-live="polite">
                <span class="tpb-description-type">{{ c.subtypes?.[0] ?? c.supertype }}</span>
                <h2>{{ c.name }}</h2>
                @for (rule of c.rules; track $index; let ruleIndex = $index) {
                  <p>{{ translatedRule(c, ruleIndex, rule) }}</p>
                }
                @if (!c.rules?.length && c.flavorText) {
                  <p>{{ c.flavorText }}</p>
                }
              </aside>
            }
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
      background: rgba(4, 4, 10, .84);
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

    .tpb-content {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: clamp(1.25rem, 3vw, 3rem);
    }

    .tpb-eyebrow {
      font-family: var(--font-family-base);
      font-size: 0.78rem;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: var(--text-secondary, #8a8090);
      text-shadow: none;
    }

    .tpb-img-wrap {
      position: relative;
      width: clamp(220px, 26vw, 320px);
      aspect-ratio: 2.5 / 3.5;
      border-radius: 24px;
      overflow: hidden;
      border: 1px solid var(--border, rgba(201, 162, 39, .2));
      background: var(--bg-card, #0f0f1a);
      padding: .5rem;
      box-shadow:
        0 0 0 1px rgba(201,162,39,.05),
        0 40px 80px rgba(0,0,0,.65),
        0 0 40px rgba(201,162,39,.04),
        inset 0 1px 0 rgba(201,162,39,.1);
    }

    .tpb-img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      border-radius: 16px;
    }
    .tpb-img-placeholder {
      width: 100%;
      height: 100%;
      background: rgba(255,255,255,.03);
      border-radius: 16px;
    }

    .tpb-description {
      width: clamp(250px, 28vw, 390px);
      max-height: min(62vh, 520px);
      overflow: auto;
      padding: 1.4rem 1.5rem;
      border: 1px solid rgba(201,162,39,.25);
      border-radius: 14px;
      background: rgba(15, 15, 26, .94);
      box-shadow: 0 24px 55px rgba(0,0,0,.55), inset 0 1px rgba(255,255,255,.04);
      color: var(--text-primary, #f0e8d0);
    }
    .tpb-description-type {
      color: var(--gold, #c9a227);
      font-size: .7rem;
      font-weight: 700;
      letter-spacing: .16em;
      text-transform: uppercase;
    }
    .tpb-description h2 {
      margin: .45rem 0 1rem;
      font-size: clamp(1.2rem, 2vw, 1.65rem);
      line-height: 1.15;
    }
    .tpb-description p {
      margin: 0;
      color: rgba(240,232,208,.88);
      font-size: clamp(.9rem, 1.25vw, 1.02rem);
      line-height: 1.65;
    }
    .tpb-description p + p { margin-top: .85rem; }

    .tpb-label {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      padding: .55rem 1rem;
      border-radius: 8px;
      background: rgba(201,162,39,.08);
      border: 1px solid rgba(201,162,39,.2);
      box-shadow: 0 12px 28px rgba(0,0,0,.5);
    }
    .tpb-used {
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: .78rem;
      letter-spacing: 3px;
      color: var(--gold, #c9a227);
      text-shadow: none;
    }
    .tpb-name {
      font-family: var(--font-family-base);
      font-weight: 500;
      font-size: 0.9rem;
      color: var(--text-primary, #f0e8d0);
      max-width: 240px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    @media (max-width: 700px) {
      .tpb-box { gap: .55rem; }
      .tpb-content { gap: .75rem; padding: 0 .75rem; }
      .tpb-img-wrap { width: clamp(145px, 42vw, 220px); border-radius: 18px; }
      .tpb-description { width: min(48vw, 260px); max-height: 54vh; padding: 1rem; }
      .tpb-description h2 { margin-bottom: .65rem; }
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
  private readonly translate = inject(TranslateService);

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
      .to({}, { duration: 2.4 })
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

  translatedRule(card: Card, index: number, fallback: string): string {
    const cardId = (card.cardId || card.id).toUpperCase().replace(/-/g, '_');
    const key = `CARD_TEXT.${cardId}.RULES.${index}`;
    const translated = this.translate.instant(key);
    return translated && translated !== key ? translated : fallback;
  }

  private emit(): void {
    if (this.emitted) return;
    this.emitted = true;
    this.done.emit();
  }
}
