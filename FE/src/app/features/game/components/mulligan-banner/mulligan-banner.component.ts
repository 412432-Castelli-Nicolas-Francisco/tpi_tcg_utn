import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  input,
  output,
} from '@angular/core';
import { gsap } from 'gsap';

/**
 * Full-screen "casino-style" announcement for a mulligan event. The banner is
 * driven by MulliganCeremonyService — once mounted, it plays its entire
 * timeline (entry, hold, exit) and then emits `done` so the service can move
 * to the next ceremony in the queue.
 */
@Component({
  selector: 'app-mulligan-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #backdrop class="mb-backdrop" [class.mb-backdrop--opp]="side() === 'opponent'">
      <div #box class="mb-box" [class.mb-box--opp]="side() === 'opponent'">
        <div class="mb-eyebrow">{{ side() === 'player' ? 'Your hand' : "Opponent's hand" }}</div>
        <div class="mb-title-row">
          <div #title class="mb-title">MULLIGAN</div>
          @if (count() > 1) {
            <div #countEl class="mb-count">&times;{{ count() }}</div>
          }
        </div>
        <div class="mb-sub">No Basic Pok&eacute;mon &mdash; hand reshuffled</div>
        @if (extra() > 0) {
          <div class="mb-extra">
            {{ side() === 'player' ? 'Opponent draws' : 'You draw' }}
            <strong>{{ extra() }}</strong>
            extra card{{ extra() === 1 ? '' : 's' }}
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .mb-backdrop {
      position: fixed;
      inset: 0;
      background:
        radial-gradient(circle at center, rgba(20, 24, 45, 0.58) 0%, rgba(0, 0, 0, 0.78) 70%);
      z-index: 250;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      backdrop-filter: blur(2px);
    }
    .mb-backdrop--opp {
      background:
        radial-gradient(circle at center, rgba(60, 16, 20, 0.5) 0%, rgba(0, 0, 0, 0.78) 72%);
    }

    .mb-box {
      position: relative;
      padding: 1.4rem 2.6rem 1.6rem;
      border-radius: 14px;
      background:
        linear-gradient(180deg, rgba(28, 32, 56, 0.95) 0%, rgba(12, 14, 28, 0.95) 100%);
      border: 2px solid #f5c84a;
      box-shadow:
        0 0 0 1px rgba(245, 200, 74, 0.35) inset,
        0 0 36px rgba(245, 200, 74, 0.55),
        0 0 90px rgba(245, 200, 74, 0.25),
        0 18px 60px rgba(0, 0, 0, 0.7);
      text-align: center;
      color: #f5f5f5;
      min-width: 360px;
      max-width: 92vw;
      transform-origin: center center;
    }
    .mb-box--opp {
      border-color: #ef6b6b;
      box-shadow:
        0 0 0 1px rgba(239, 107, 107, 0.32) inset,
        0 0 36px rgba(239, 107, 107, 0.5),
        0 0 90px rgba(239, 107, 107, 0.22),
        0 18px 60px rgba(0, 0, 0, 0.7);
    }

    .mb-eyebrow {
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 0.74rem;
      letter-spacing: 3px;
      text-transform: uppercase;
      color: rgba(255, 255, 255, 0.65);
      margin-bottom: 0.35rem;
    }

    .mb-title-row {
      display: flex;
      align-items: baseline;
      justify-content: center;
      gap: 0.85rem;
      margin: 0.1rem 0 0.5rem;
    }

    .mb-title {
      font-family: 'Cinzel', 'Georgia', serif;
      font-weight: 900;
      font-size: clamp(2.4rem, 6vw, 3.6rem);
      color: #f5c84a;
      letter-spacing: 1px;
      text-shadow:
        0 0 12px rgba(245, 200, 74, 0.85),
        0 0 28px rgba(245, 200, 74, 0.45),
        0 2px 0 #2a1e02;
      line-height: 1;
    }
    .mb-box--opp .mb-title {
      color: #ff7676;
      text-shadow:
        0 0 12px rgba(255, 118, 118, 0.85),
        0 0 28px rgba(255, 118, 118, 0.45),
        0 2px 0 #3a0c0c;
    }

    .mb-count {
      font-family: 'Cinzel', 'Georgia', serif;
      font-weight: 900;
      font-size: clamp(1.6rem, 4vw, 2.4rem);
      color: #fff;
      text-shadow: 0 0 10px rgba(255, 255, 255, 0.5);
    }

    .mb-sub {
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 0.95rem;
      color: rgba(255, 255, 255, 0.86);
      margin-top: 0.15rem;
    }

    .mb-extra {
      margin-top: 0.9rem;
      padding-top: 0.7rem;
      border-top: 1px solid rgba(255, 255, 255, 0.12);
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 0.92rem;
      color: #fde6a3;
    }
    .mb-box--opp .mb-extra { color: #ffd0d0; }
    .mb-extra strong {
      font-weight: 800;
      color: #fff;
      margin: 0 0.15rem;
    }
  `],
  host: { class: 'block' },
})
export class MulliganBannerComponent implements OnInit, OnDestroy {
  readonly side = input.required<'player' | 'opponent'>();
  readonly count = input.required<number>();
  readonly extra = input<number>(0);
  readonly done = output<void>();

  @ViewChild('backdrop', { static: true }) backdrop!: ElementRef<HTMLElement>;
  @ViewChild('box', { static: true }) box!: ElementRef<HTMLElement>;
  @ViewChild('title', { static: true }) title!: ElementRef<HTMLElement>;

  private tl?: gsap.core.Timeline;
  private emitted = false;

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
        this.box.nativeElement,
        { scale: 0.5, autoAlpha: 0, y: 24 },
        { scale: 1, autoAlpha: 1, y: 0, duration: 0.46, ease: 'back.out(2.1)' },
        '-=0.06',
      )
      .fromTo(
        this.title.nativeElement,
        { letterSpacing: '0px' },
        { letterSpacing: '6px', duration: 0.5, ease: 'power2.out' },
        '<',
      )
      // Short shake — six 60ms ticks alternating direction.
      .to(this.box.nativeElement, {
        keyframes: [
          { rotation: -1.6, x: -3 },
          { rotation: 1.6, x: 3 },
          { rotation: -1.2, x: -2 },
          { rotation: 1.2, x: 2 },
          { rotation: -0.6, x: -1 },
          { rotation: 0, x: 0 },
        ],
        duration: 0.42,
        ease: 'sine.inOut',
      }, '-=0.1')
      // Hold the message so the player has time to read it.
      .to({}, { duration: 1.55 })
      .to(this.backdrop.nativeElement, { autoAlpha: 0, duration: 0.32, ease: 'sine.in' })
      .to(
        this.box.nativeElement,
        { scale: 0.92, y: -12, autoAlpha: 0, duration: 0.32, ease: 'power2.in' },
        '<',
      );

    this.tl = tl;
  }

  ngOnDestroy(): void {
    this.tl?.kill();
    this.emit();
  }

  private emit(): void {
    if (this.emitted) return;
    this.emitted = true;
    this.done.emit();
  }
}
