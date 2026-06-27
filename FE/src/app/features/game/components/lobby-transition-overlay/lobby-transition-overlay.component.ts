import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { gsap } from 'gsap';
import { LobbyTransitionService } from '../../services/lobby-transition.service';
import { TranslatePipe } from '@ngx-translate/core';

const STREAK_COUNT = 18;
const STREAK_COLORS = ['#f5c84a', '#fbbf24', '#fff', '#a78bfa', '#5eead4'];

@Component({
  selector: 'app-lobby-transition-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div #backdrop class="lto-backdrop">
      <div #streaks class="lto-streaks"></div>

      <div #ball class="lto-ball">
        <svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <clipPath id="lto-top"><rect x="0" y="0" width="100" height="47"/></clipPath>
            <clipPath id="lto-bot"><rect x="0" y="53" width="100" height="47"/></clipPath>
            <filter id="lto-glow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="3" result="blur"/>
              <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
          </defs>
          <circle cx="50" cy="50" r="46" fill="#dc2626" clip-path="url(#lto-top)" filter="url(#lto-glow)"/>
          <circle cx="50" cy="50" r="46" fill="#f1f5f9" clip-path="url(#lto-bot)"/>
          <rect x="0" y="44" width="100" height="12" fill="#1e1e2e"/>
          <circle cx="50" cy="50" r="13" fill="#1e1e2e"/>
          <circle cx="50" cy="50" r="9" fill="#f1f5f9"/>
        </svg>
      </div>

      <p #label class="lto-label">{{ 'GAME.TRANSITION.LEAVING' | translate }}</p>

      <div #curtain class="lto-curtain"></div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .lto-backdrop {
      position: fixed;
      inset: 0;
      z-index: 9000;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.6rem;
      background: rgba(4, 4, 12, 0);
      pointer-events: all;
      overflow: hidden;
    }

    .lto-streaks {
      position: absolute;
      inset: 0;
      pointer-events: none;
      overflow: hidden;
    }

    .lto-streaks span {
      position: absolute;
      top: 50%;
      left: 50%;
      height: 2px;
      border-radius: 2px;
      transform-origin: left center;
      opacity: 0;
    }

    .lto-ball {
      position: relative;
      width: 110px;
      height: 110px;
      filter: drop-shadow(0 0 22px rgba(220, 38, 38, 0.6))
              drop-shadow(0 0 8px rgba(251, 191, 36, 0.35));
    }

    .lto-ball svg {
      width: 100%;
      height: 100%;
    }

    .lto-label {
      font-family: var(--font-family-base);
      font-size: 0.82rem;
      font-weight: 600;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--gold-dim, #a08020);
      margin: 0;
      text-align: center;
    }

    .lto-curtain {
      position: absolute;
      inset: 0;
      background: #000;
      transform: scaleX(0);
      transform-origin: right center;
      pointer-events: none;
    }
  `],
  host: { class: 'block' },
})
export class LobbyTransitionOverlayComponent implements OnInit, OnDestroy {
  private readonly svc = inject(LobbyTransitionService);

  @ViewChild('backdrop', { static: true }) backdrop!: ElementRef<HTMLElement>;
  @ViewChild('ball', { static: true }) ball!: ElementRef<HTMLElement>;
  @ViewChild('label', { static: true }) label!: ElementRef<HTMLElement>;
  @ViewChild('streaks', { static: true }) streaks!: ElementRef<HTMLElement>;
  @ViewChild('curtain', { static: true }) curtain!: ElementRef<HTMLElement>;

  private tl?: gsap.core.Timeline;
  private notified = false;

  ngOnInit(): void {
    this.spawnStreaks();
    this.buildTimeline();
  }

  ngOnDestroy(): void {
    this.tl?.kill();
    this.notify();
  }

  private notify(): void {
    if (this.notified) return;
    this.notified = true;
    this.svc.done();
  }

  private buildTimeline(): void {
    const backdrop = this.backdrop.nativeElement;
    const ball     = this.ball.nativeElement;
    const label    = this.label.nativeElement;
    const curtain  = this.curtain.nativeElement;

    gsap.set(backdrop, { backgroundColor: 'rgba(4,4,12,0)' });
    gsap.set(ball,    { autoAlpha: 0, scale: 0.55, y: 30, rotation: -20 });
    gsap.set(label,   { autoAlpha: 0, y: 8 });
    gsap.set(curtain, { scaleX: 0, transformOrigin: 'right center' });

    const tl = gsap.timeline({ onComplete: () => this.notify() });

    // 1. Backdrop fades to dark
    tl.to(backdrop, {
      backgroundColor: 'rgba(4,4,12,0.82)',
      duration: 0.28,
      ease: 'sine.out',
    });

    // 2. Pokéball bounces in
    tl.to(ball, {
      autoAlpha: 1,
      scale: 1,
      y: 0,
      duration: 0.48,
      ease: 'back.out(2)',
    }, '-=0.08');

    // 3. Pokéball spins
    tl.to(ball, {
      rotation: 340,
      duration: 0.72,
      ease: 'power2.inOut',
    }, '-=0.3');

    // 4. Wobble settle
    tl.to(ball, {
      keyframes: [
        { rotation: 348, duration: 0.1 },
        { rotation: 334, duration: 0.1 },
        { rotation: 340, duration: 0.1 },
      ],
    }, '>');

    // 5. Label fades in
    tl.to(label, {
      autoAlpha: 1,
      y: 0,
      duration: 0.28,
      ease: 'sine.out',
    }, '-=0.18');

    // 6. Brief hold
    tl.to({}, { duration: 0.72 });

    // 7. Ball pulses then implodes with label
    tl.to(ball, { scale: 1.1, duration: 0.16, ease: 'sine.out' });
    tl.to(ball,  { scale: 0, autoAlpha: 0, duration: 0.3, ease: 'power3.in' });
    tl.to(label, { autoAlpha: 0, y: -6, duration: 0.22, ease: 'sine.in' }, '<');

    // 8. Black curtain wipes across
    tl.to(curtain, {
      scaleX: 1,
      transformOrigin: 'right center',
      duration: 0.36,
      ease: 'power3.in',
    });

    tl.to({}, { duration: 0.18 });

    this.tl = tl;
    this.buildStreakAnimation();
  }

  private buildStreakAnimation(): void {
    const layer = this.streaks.nativeElement;
    const spans = Array.from(layer.querySelectorAll('span')) as HTMLElement[];
    spans.forEach((s, i) => {
      const angle = (i / STREAK_COUNT) * Math.PI * 2;
      const dist  = 200 + Math.random() * 300;
      const tx    = Math.cos(angle) * dist;
      const ty    = Math.sin(angle) * dist;
      const len   = 40 + Math.random() * 80;

      gsap.set(s, { width: `${len}px`, rotation: (angle * 180) / Math.PI, x: 0, y: 0, opacity: 0 });

      gsap.timeline({ delay: 0.35 + i * 0.018 })
        .to(s, { opacity: 1, duration: 0.12, ease: 'sine.out' })
        .to(s, { x: tx, y: ty, duration: 0.5 + Math.random() * 0.2, ease: 'power2.out' }, '<')
        .to(s, { opacity: 0, scaleX: 0.3, duration: 0.22, ease: 'sine.in' }, '-=0.2');
    });
  }

  private spawnStreaks(): void {
    const layer = this.streaks.nativeElement;
    for (let i = 0; i < STREAK_COUNT; i++) {
      const s = document.createElement('span');
      const color = STREAK_COLORS[i % STREAK_COLORS.length];
      s.style.background = `linear-gradient(90deg, transparent, ${color})`;
      layer.appendChild(s);
    }
  }
}
