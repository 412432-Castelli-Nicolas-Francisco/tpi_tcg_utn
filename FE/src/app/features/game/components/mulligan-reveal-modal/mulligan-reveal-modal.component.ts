import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { gsap } from 'gsap';
import { TranslatePipe } from '@ngx-translate/core';
import { AudioService } from '../../../../shared/services/audio.service';

/**
 * Shows the opponent's revealed hand during a mulligan ceremony.
 * Displayed to the player who did NOT mulligan.
 * - 7 cards flip from back to front with a GSAP stagger.
 * - Countdown reflects the server-authoritative deadline.
 * - Emits continueClicked when the button is pressed or when the countdown reaches 0
 *   (the BE timer will fire independently if the modal is ignored).
 */
@Component({
  selector: 'app-mulligan-reveal-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div #backdrop class="mr-backdrop">
      <div #box class="mr-box">
        <p class="mr-eyebrow">{{ 'GAME.BOARD.MULLIGAN_REVEAL_TITLE' | translate }}</p>
        <p class="mr-subtitle">
          {{ 'GAME.BOARD.MULLIGAN_REVEAL_SUBTITLE' | translate: { count: mulliganCount() } }}
        </p>

        <div class="mr-grid">
          @for (cardId of handCards(); track cardId + $index) {
            <div class="mr-card-scene">
              <div #card class="mr-card">
                <div class="mr-card__face mr-card__back">
                  <img src="/card-back.png" alt="" draggable="false" />
                </div>
                <div class="mr-card__face mr-card__front">
                  <img [src]="cardUrl(cardId)" alt="" draggable="false" />
                </div>
              </div>
            </div>
          }
        </div>

        <div class="mr-footer">
          <span class="mr-countdown" [class.mr-countdown--urgent]="secondsLeft() <= 3">
            {{ secondsLeft() }}s
          </span>
          <button #continueBtn class="mr-btn" (click)="handleContinue()">
            {{ 'GAME.BOARD.MULLIGAN_REVEAL_CONTINUE' | translate }}
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .mr-backdrop {
      position: fixed;
      inset: 0;
      z-index: 260;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(4, 4, 10, .88);
      backdrop-filter: blur(3px);
    }

    .mr-box {
      background: var(--bg-card, #0f0f1a);
      border: 1px solid rgba(201, 162, 39, .25);
      border-radius: 20px;
      padding: 1.6rem 1.8rem 1.4rem;
      max-width: min(780px, 96vw);
      width: 100%;
      box-shadow:
        0 0 0 1px rgba(201, 162, 39, .05),
        0 40px 80px rgba(0, 0, 0, .7),
        inset 0 1px 0 rgba(201, 162, 39, .1);
      transform-origin: center center;
    }

    .mr-eyebrow {
      margin: 0 0 .25rem;
      font-family: var(--font-family-base);
      font-size: .75rem;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: var(--gold-light, #e8c547);
      text-align: center;
    }

    .mr-subtitle {
      margin: 0 0 1.1rem;
      font-family: var(--font-family-base);
      font-size: .92rem;
      color: var(--text-secondary, #8a8090);
      text-align: center;
    }

    .mr-grid {
      display: flex;
      gap: .55rem;
      justify-content: center;
      flex-wrap: wrap;
    }

    .mr-card-scene {
      perspective: 600px;
      width: clamp(68px, 9vw, 88px);
      aspect-ratio: 2 / 3;
    }

    .mr-card {
      width: 100%;
      height: 100%;
      position: relative;
      transform-style: preserve-3d;
      border-radius: 7px;
    }

    .mr-card__face {
      position: absolute;
      inset: 0;
      border-radius: 7px;
      overflow: hidden;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
    }

    .mr-card__face img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 7px;
      user-select: none;
      -webkit-user-drag: none;
      display: block;
    }

    .mr-card__back {
      transform: rotateY(0deg);
      box-shadow: 0 2px 12px rgba(0,0,0,.5);
    }

    .mr-card__front {
      transform: rotateY(180deg);
      box-shadow: 0 2px 12px rgba(0,0,0,.5);
    }

    .mr-footer {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 1rem;
      margin-top: 1.2rem;
      padding-top: .9rem;
      border-top: 1px solid rgba(201, 162, 39, .1);
    }

    .mr-countdown {
      font-family: var(--font-family-base);
      font-size: .88rem;
      font-weight: 600;
      color: var(--text-secondary, #8a8090);
      min-width: 2.5rem;
      text-align: right;
      transition: color .2s;
    }
    .mr-countdown--urgent { color: #fb7185; }

    .mr-btn {
      padding: .5rem 1.6rem;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      border: 1px solid rgba(251, 191, 36, .62);
      border-radius: 7px;
      font-family: var(--font-family-base);
      font-weight: 700;
      font-size: .82rem;
      letter-spacing: .04em;
      cursor: pointer;
      transition: background .15s, border-color .15s;
    }
    .mr-btn:hover { background: rgba(251, 191, 36, .14); border-color: rgba(251, 191, 36, .9); }
  `],
  host: { class: 'block' },
})
export class MulliganRevealModalComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly audioService = inject(AudioService);

  readonly handCards = input.required<string[]>();
  readonly mulliganCount = input.required<number>();
  readonly deadlineEpochMs = input.required<number>();
  readonly continueClicked = output<void>();

  @ViewChild('backdrop', { static: true }) backdropEl!: ElementRef<HTMLElement>;
  @ViewChild('box', { static: true }) boxEl!: ElementRef<HTMLElement>;
  @ViewChildren('card') cardEls!: QueryList<ElementRef<HTMLElement>>;

  readonly secondsLeft = signal(0);

  private flipTl?: gsap.core.Timeline;
  private ticker?: ReturnType<typeof setInterval>;
  private emitted = false;

  ngOnInit(): void {
    this.updateCountdown();
    this.ticker = setInterval(() => this.updateCountdown(), 100);

    gsap.fromTo(
      this.backdropEl.nativeElement,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.2, ease: 'sine.out' },
    );
    gsap.fromTo(
      this.boxEl.nativeElement,
      { scale: 0.88, autoAlpha: 0, y: 20 },
      { scale: 1, autoAlpha: 1, y: 0, duration: 0.36, ease: 'back.out(1.8)', delay: 0.06 },
    );
  }

  ngAfterViewInit(): void {
    const cards = this.cardEls.toArray().map((r) => r.nativeElement);
    // All card wrappers start face-down (back visible, front hidden at 180deg)
    gsap.set(cards, { rotateY: 0 });

    this.flipTl = gsap.timeline({ delay: 0.3 });
    cards.forEach((card, i) => {
      this.flipTl!.to(
        card,
        { rotateY: 180, duration: 0.45, ease: 'power2.out' },
        i * 0.08,
      );
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.ticker);
    this.flipTl?.kill();
    this.emit();
  }

  handleContinue(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.emit();
  }

  cardUrl(cardId: string): string {
    return `/api/cards/${cardId}/image/small`;
  }

  private updateCountdown(): void {
    const s = Math.max(0, Math.ceil((this.deadlineEpochMs() - Date.now()) / 1000));
    this.secondsLeft.set(s);
    if (s <= 0) {
      this.emit();
    }
  }

  private emit(): void {
    if (this.emitted) return;
    this.emitted = true;
    this.continueClicked.emit();
  }
}
