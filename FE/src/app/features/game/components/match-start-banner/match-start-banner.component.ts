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

const PARTICLE_COUNT = 28;
const PARTICLE_COLORS = ['#f5c84a', '#ff6b6b', '#5eead4', '#a78bfa', '#fbbf24', '#fff'];

/**
 * Full-screen "DUEL!" banner shown once at GAME_START. Driven by
 * MatchStartOverlayService — mounts, plays its timeline (entrance, particles
 * burst, hold, exit), then emits `done` so the service clears its signal.
 */
@Component({
  selector: 'app-match-start-banner',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #backdrop class="msb-backdrop">
      <div #particles class="msb-particles"></div>
      <div #box class="msb-box">
        <div class="msb-eyebrow">Turn {{ turnNumber() }}</div>
        <div #title class="msb-title">DUEL!</div>
        <div #sub class="msb-sub" [class.msb-sub--me]="firstSide() === 'me'">
          {{ firstSide() === 'me' ? 'You go first' : 'Opponent goes first' }}
        </div>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .msb-backdrop {
      position: fixed;
      inset: 0;
      background:
        radial-gradient(circle at center, rgba(20, 22, 40, 0.55) 0%, rgba(0, 0, 0, 0.82) 75%);
      z-index: 260;
      display: flex;
      align-items: center;
      justify-content: center;
      pointer-events: none;
      backdrop-filter: blur(3px);
    }

    .msb-particles {
      position: absolute;
      inset: 0;
      overflow: hidden;
      pointer-events: none;
    }
    .msb-particles span {
      position: absolute;
      left: 50%;
      top: 50%;
      width: 10px;
      height: 10px;
      border-radius: 50%;
      transform: translate(-50%, -50%);
      will-change: transform, opacity;
      filter: drop-shadow(0 0 6px currentColor);
    }

    .msb-box {
      position: relative;
      padding: 1.4rem 3rem 1.8rem;
      border-radius: 16px;
      background:
        linear-gradient(180deg, rgba(28, 32, 56, 0.92) 0%, rgba(10, 12, 24, 0.96) 100%);
      border: 2px solid #f5c84a;
      box-shadow:
        0 0 0 1px rgba(245, 200, 74, 0.4) inset,
        0 0 50px rgba(245, 200, 74, 0.6),
        0 0 120px rgba(245, 200, 74, 0.3),
        0 22px 70px rgba(0, 0, 0, 0.75);
      text-align: center;
      color: #f5f5f5;
      min-width: 360px;
      max-width: 92vw;
      transform-origin: center center;
    }

    .msb-eyebrow {
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 0.78rem;
      letter-spacing: 4px;
      text-transform: uppercase;
      color: rgba(255, 255, 255, 0.68);
      margin-bottom: 0.4rem;
    }

    .msb-title {
      font-family: 'Cinzel', 'Georgia', serif;
      font-weight: 900;
      font-size: clamp(3rem, 8vw, 4.8rem);
      color: #f5c84a;
      letter-spacing: 4px;
      text-shadow:
        0 0 14px rgba(245, 200, 74, 0.9),
        0 0 32px rgba(245, 200, 74, 0.55),
        0 3px 0 #2a1e02;
      line-height: 1;
      margin: 0.1rem 0 0.6rem;
    }

    .msb-sub {
      font-family: 'Inter', system-ui, sans-serif;
      font-size: 1.05rem;
      font-weight: 600;
      color: rgba(255, 255, 255, 0.92);
      letter-spacing: 1px;
    }
    .msb-sub--me {
      color: #fde68a;
      text-shadow: 0 0 12px rgba(253, 230, 138, 0.5);
    }
  `],
  host: { class: 'block' },
})
export class MatchStartBannerComponent implements OnInit, OnDestroy {
  readonly firstSide = input.required<'me' | 'opponent'>();
  readonly turnNumber = input<number>(1);
  readonly done = output<void>();

  @ViewChild('backdrop', { static: true }) backdrop!: ElementRef<HTMLElement>;
  @ViewChild('box', { static: true }) box!: ElementRef<HTMLElement>;
  @ViewChild('title', { static: true }) title!: ElementRef<HTMLElement>;
  @ViewChild('sub', { static: true }) sub!: ElementRef<HTMLElement>;
  @ViewChild('particles', { static: true }) particles!: ElementRef<HTMLElement>;

  private tl?: gsap.core.Timeline;
  private emitted = false;

  ngOnInit(): void {
    this.spawnParticles();

    const tl = gsap.timeline({
      onComplete: () => this.emit(),
      onInterrupt: () => this.emit(),
    });

    tl.fromTo(
      this.backdrop.nativeElement,
      { autoAlpha: 0 },
      { autoAlpha: 1, duration: 0.2, ease: 'sine.out' },
    )
      .fromTo(
        this.box.nativeElement,
        { scale: 0.4, autoAlpha: 0, y: 30 },
        { scale: 1, autoAlpha: 1, y: 0, duration: 0.5, ease: 'back.out(2.3)' },
        '-=0.08',
      )
      .fromTo(
        this.title.nativeElement,
        { letterSpacing: '0px', scale: 0.9 },
        { letterSpacing: '8px', scale: 1, duration: 0.55, ease: 'power3.out' },
        '<',
      )
      .fromTo(
        this.sub.nativeElement,
        { autoAlpha: 0, y: 8 },
        { autoAlpha: 1, y: 0, duration: 0.32, ease: 'sine.out' },
        '-=0.2',
      )
      .to(this.box.nativeElement, {
        keyframes: [
          { rotation: -1.4, x: -3 },
          { rotation: 1.4, x: 3 },
          { rotation: -0.8, x: -2 },
          { rotation: 0, x: 0 },
        ],
        duration: 0.32,
        ease: 'sine.inOut',
      }, '-=0.12')
      .to({}, { duration: 1.55 })
      .to(this.backdrop.nativeElement, { autoAlpha: 0, duration: 0.36, ease: 'sine.in' })
      .to(
        this.box.nativeElement,
        { scale: 0.94, y: -16, autoAlpha: 0, duration: 0.36, ease: 'power2.in' },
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

  private spawnParticles(): void {
    const layer = this.particles.nativeElement;
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const p = document.createElement('span');
      const color = PARTICLE_COLORS[i % PARTICLE_COLORS.length];
      p.style.background = color;
      p.style.color = color;
      const size = 6 + Math.random() * 10;
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      layer.appendChild(p);

      const angle = (i / PARTICLE_COUNT) * Math.PI * 2 + Math.random() * 0.6;
      const distance = 160 + Math.random() * 220;
      const tx = Math.cos(angle) * distance;
      const ty = Math.sin(angle) * distance;

      gsap.set(p, { x: 0, y: 0, scale: 0.4, autoAlpha: 0 });
      gsap.timeline({ delay: 0.18 + Math.random() * 0.15 })
        .to(p, { autoAlpha: 1, scale: 1, duration: 0.18, ease: 'sine.out' })
        .to(p, {
          x: tx,
          y: ty,
          duration: 0.85 + Math.random() * 0.25,
          ease: 'power2.out',
        }, '<')
        .to(p, { autoAlpha: 0, scale: 0.3, duration: 0.4, ease: 'sine.in' }, '-=0.35');
    }
  }
}
