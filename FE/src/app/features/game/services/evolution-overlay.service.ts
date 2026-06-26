import { Injectable, OnDestroy } from '@angular/core';
import { gsap } from 'gsap';

export interface EvolutionController {
  /** Plays the collision reveal and disposes the overlay. */
  commit(): Promise<void>;
  /** Plays the rejection shake and disposes the overlay. */
  reject(): Promise<void>;
  /** Tears down the overlay without playing any outro (defensive cleanup). */
  dispose(): void;
}

const LAYER_ID = 'card-flight-layer';

/**
 * Full-screen evolution ceremony — dark backdrop, base-pokemon card flies to
 * center, evolution card charges in from the right, they collide with a flash +
 * confetti, the evolved card holds then shrinks back to the slot.
 *
 * Pattern mirrors TrainerPlayBannerComponent but lives as a pure DOM/GSAP
 * service so it decouples from Angular's render cycle during the optimistic
 * STATE_SYNC swap.
 */
@Injectable({ providedIn: 'root' })
export class EvolutionOverlayService implements OnDestroy {
  private readonly ctx = gsap.context(() => {});
  private reducedMotion = false;

  constructor() {
    gsap.matchMedia().add('(prefers-reduced-motion: reduce)', () => {
      this.reducedMotion = true;
      return () => {
        this.reducedMotion = false;
      };
    });
  }

  /**
   * @param targetEl     The in-play slot element (base pokemon).
   * @param baseCardUrl  Image URL for the base pokemon card.
   * @param evoCardUrl   Image URL for the evolution card.
   * @param pokemonName  Display name shown in the label (optional).
   * @param evoSubtypes   Evolution-card subtypes, currently used only to keep
   *                      callers compatible while the animation stays generic.
   */
  start(
    targetEl: HTMLElement,
    baseCardUrl: string,
    evoCardUrl: string,
    pokemonName?: string,
    evoSubtypes: readonly string[] = [],
  ): EvolutionController {
    if (this.reducedMotion) return this.noopController();

    const layer = document.getElementById(LAYER_ID);
    if (!layer) return this.noopController();

    const slotRect = targetEl.getBoundingClientRect();
    if (slotRect.width === 0 || slotRect.height === 0) return this.noopController();

    // Banner card dimensions — mirror TrainerPlayBannerComponent sizing.
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cardW = Math.min(320, Math.max(220, vw * 0.26));
    const cardH = cardW * (3.5 / 2.5);
    const cardLeft = vw / 2 - cardW / 2;
    const cardTop = vh / 2 - cardH / 2;

    // Offset from banner-center to slot-center (used to fly FROM/TO the slot).
    const slotCX = slotRect.left + slotRect.width / 2;
    const slotCY = slotRect.top + slotRect.height / 2;
    const bannerCX = vw / 2;
    const bannerCY = vh / 2;
    const initDX = slotCX - bannerCX;
    const initDY = slotCY - bannerCY;
    const initScale = slotRect.width / cardW;

    // Build overlay elements.
    const backdrop = this.buildBackdrop();
    const isMega = evoSubtypes.some(subtype => subtype.toLowerCase() === 'mega');
    const eyebrow = this.buildEyebrow(isMega ? 'MEGA EVOLVING...' : 'EVOLVING...');
    const baseCard = this.buildCardEl(baseCardUrl, cardW, cardH, cardLeft, cardTop);
    const evoCard = this.buildCardEl(evoCardUrl, cardW, cardH, cardLeft, cardTop);
    const label = this.buildLabel(pokemonName ?? '');

    // Eyebrow sits just above the card.
    gsap.set(eyebrow, {
      left: cardLeft,
      top: cardTop - 40,
      width: cardW,
    });
    // Label sits just below the card.
    gsap.set(label, {
      xPercent: -50,
      left: vw / 2,
      top: cardTop + cardH + 14,
    });

    // Initial hidden / off-screen states.
    gsap.set(backdrop, { autoAlpha: 0 });
    gsap.set(eyebrow, { autoAlpha: 0 });
    gsap.set(label, { autoAlpha: 0 });
    gsap.set(baseCard, {
      x: initDX,
      y: initDY,
      scale: initScale,
      autoAlpha: 0,
      rotation: -3,
    });
    // Evo card starts off-screen to the right.
    gsap.set(evoCard, {
      x: vw - cardLeft + 40,
      y: 0,
      scale: 0.75,
      autoAlpha: 0,
      rotation: 8,
    });

    layer.appendChild(backdrop);
    layer.appendChild(eyebrow);
    layer.appendChild(baseCard);
    layer.appendChild(evoCard);
    layer.appendChild(label);

    let disposed = false;
    let tornDown = false;
    let pulseTl: gsap.core.Timeline | null = null;

    // Phase 1 — build-up: backdrop + base card flies from slot to center.
    this.ctx.add(() => {
      const tl = gsap.timeline();
      tl.to(backdrop, { autoAlpha: 1, duration: 0.18, ease: 'sine.out' })
        .to(
          baseCard,
          { x: 0, y: 0, scale: 1, autoAlpha: 1, rotation: -2, duration: 0.45, ease: 'back.out(1.8)' },
          '-=0.05',
        )
        .to(eyebrow, { autoAlpha: 1, duration: 0.2, ease: 'sine.out' }, '-=0.25')
        .to(label, { autoAlpha: 1, duration: 0.22, ease: 'back.out(2)' }, '-=0.15')
        .add(() => {
          // Gentle pulse loop while waiting for the BE verdict.
          pulseTl = gsap.timeline({ repeat: -1 });
          pulseTl
            .to(baseCard, { scale: 1.05, duration: 0.65, ease: 'sine.inOut' })
            .to(baseCard, { scale: 1.0, duration: 0.65, ease: 'sine.inOut' });
        });
    });

    const teardown = () => {
      if (tornDown) return;
      tornDown = true;
      backdrop.remove();
      eyebrow.remove();
      baseCard.remove();
      evoCard.remove();
      label.remove();
    };

    return {
      commit: () =>
        new Promise<void>(resolve => {
          if (disposed) {
            resolve();
            return;
          }
          disposed = true;
          pulseTl?.kill();

          const commitTl = gsap.timeline({
            onComplete: () => {
              teardown();
              resolve();
            },
          });

          // Charge: base slides left, evo card enters from right and slides left too.
          commitTl
            .to(baseCard, { x: -cardW * 0.38, duration: 0.28, ease: 'power2.out' })
            .to(
              evoCard,
              { x: cardW * 0.38, autoAlpha: 1, scale: 1, rotation: -3, duration: 0.28, ease: 'power2.out' },
              '<',
            )
            // Impact: both slam to center.
            .to(baseCard, { x: 0, duration: 0.11, ease: 'power3.in' })
            .to(evoCard, { x: 0, rotation: -2, duration: 0.11, ease: 'power3.in' }, '<')
            // Impact effects fire at collision moment.
            .add(() => {
              this.emitFlash(layer);
              const fakeRect = {
                left: cardLeft,
                top: cardTop,
                width: cardW,
                height: cardH,
              } as DOMRect;
              this.emitShockwaveRing(fakeRect, layer);
              this.emitConfetti(fakeRect, layer, 24, 1.0);
              gsap.delayedCall(0.18, () => {
                if (!tornDown) this.emitConfetti(fakeRect, layer, 14, 0.7);
              });
            })
            // Base card disappears in the flash.
            .to(baseCard, { autoAlpha: 0, scale: 1.08, duration: 0.1, ease: 'power2.in' }, '<')
            // Evo card settle wobble.
            .to(evoCard, { rotation: 2, duration: 0.07, ease: 'sine.inOut', yoyo: true, repeat: 3 })
            // Swap eyebrow text to "EVOLVED!".
            .add(() => {
              eyebrow.textContent = 'EVOLVED!';
            })
            // Hold.
            .to({}, { duration: 1.3 })
            // Exit: evo card shrinks back to slot, backdrop + label fade out.
            .to(evoCard, {
              x: initDX,
              y: initDY,
              scale: initScale * 0.85,
              autoAlpha: 0,
              rotation: 0,
              duration: 0.32,
              ease: 'power2.in',
            })
            .to(backdrop, { autoAlpha: 0, duration: 0.26, ease: 'sine.in' }, '-=0.18')
            .to([eyebrow, label], { autoAlpha: 0, duration: 0.18, ease: 'sine.in' }, '<')
            // Purple glow on the card slot once the overlay clears.
            .add(() => { this.emitCardGlow(targetEl); });
        }),

      reject: () =>
        new Promise<void>(resolve => {
          if (disposed) {
            resolve();
            return;
          }
          disposed = true;
          pulseTl?.kill();

          eyebrow.textContent = 'BLOCKED!';
          (eyebrow as HTMLElement).style.color = 'rgba(255,80,80,0.9)';

          gsap.timeline({
            onComplete: () => {
              teardown();
              resolve();
            },
          })
            // Red glow flash on base card.
            .to(baseCard, {
              filter: 'drop-shadow(0 0 18px rgba(255,80,80,0.9))',
              duration: 0.08,
              ease: 'power1.out',
            })
            // Shake.
            .to(baseCard, {
              keyframes: [
                { x: -8, duration: 0.05 },
                { x: 8, duration: 0.05 },
                { x: -8, duration: 0.05 },
                { x: 8, duration: 0.05 },
                { x: 0, duration: 0.05 },
              ],
            })
            // Card shrinks back to slot.
            .to(
              baseCard,
              { x: initDX, y: initDY, scale: initScale, autoAlpha: 0, rotation: 0, duration: 0.28, ease: 'power2.in' },
              '-=0.05',
            )
            .to(backdrop, { autoAlpha: 0, duration: 0.25, ease: 'sine.in' }, '<')
            .to([eyebrow, label], { autoAlpha: 0, duration: 0.2, ease: 'sine.in' }, '<');
        }),

      dispose: () => {
        if (disposed) return;
        disposed = true;
        pulseTl?.kill();
        teardown();
      },
    };
  }

  /**
   * Purple fire glow overlaid on the evolved card slot, fades out over 2s.
   * Positioned via a fixed div on the card-flight-layer so it sits above the
   * board without touching the slot element's own styles.
   */
  private emitCardGlow(el: HTMLElement): void {
    const layer = document.getElementById(LAYER_ID);
    if (!layer) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const pad = 14;
    const glow = document.createElement('div');
    glow.style.cssText = [
      'position:fixed',
      `left:${rect.left - pad}px`,
      `top:${rect.top - pad}px`,
      `width:${rect.width + pad * 2}px`,
      `height:${rect.height + pad * 2}px`,
      'border-radius:16px',
      'pointer-events:none',
      'will-change:opacity',
      'box-shadow:' +
        '0 0 18px 8px rgba(168,85,247,0.95),' +
        '0 0 42px 18px rgba(126,34,206,0.80),' +
        '0 0 80px 30px rgba(109,40,217,0.55),' +
        'inset 0 0 16px 4px rgba(216,180,254,0.35)',
      'border:1px solid rgba(192,132,252,0.55)',
    ].join(';');
    layer.appendChild(glow);

    this.ctx.add(() => {
      gsap.timeline({ onComplete: () => glow.remove() })
        // Quick flicker burst simulating fire ignition
        .fromTo(glow, { opacity: 0 }, { opacity: 1,   duration: 0.08, ease: 'power2.out' })
        .to(glow,                       { opacity: 0.6, duration: 0.10, ease: 'sine.inOut' })
        .to(glow,                       { opacity: 1,   duration: 0.10, ease: 'sine.inOut' })
        .to(glow,                       { opacity: 0.7, duration: 0.12, ease: 'sine.inOut' })
        .to(glow,                       { opacity: 1,   duration: 0.10, ease: 'sine.inOut' })
        // Smooth 2s fade to nothing
        .to(glow,                       { opacity: 0,   duration: 1.9,  ease: 'power2.in'  });
    });
  }

  ngOnDestroy(): void {
    this.ctx.revert();
  }

  private buildBackdrop(): HTMLDivElement {
    const div = document.createElement('div');
    div.style.cssText = [
      'position:fixed',
      'inset:0',
      'pointer-events:none',
      'background:radial-gradient(circle at center,rgba(15,18,36,0.55) 0%,rgba(0,0,0,0.78) 75%)',
      'backdrop-filter:blur(2.5px)',
    ].join(';');
    return div;
  }

  private buildCardEl(
    url: string,
    w: number,
    h: number,
    left: number,
    top: number,
  ): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.style.cssText = [
      'position:fixed',
      `left:${left}px`,
      `top:${top}px`,
      `width:${w}px`,
      `height:${h}px`,
      'pointer-events:none',
      'border-radius:14px',
      'overflow:hidden',
      'border:2px solid #f5c84a',
      'box-shadow:0 0 0 1px rgba(245,200,74,0.4) inset,0 0 36px rgba(245,200,74,0.55),0 0 80px rgba(245,200,74,0.28),0 22px 60px rgba(0,0,0,0.7)',
      'transform-origin:center center',
      'will-change:transform,opacity',
    ].join(';');
    const img = document.createElement('img');
    img.src = url;
    img.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
    img.draggable = false;
    wrap.appendChild(img);
    return wrap;
  }

  private buildEyebrow(text: string): HTMLDivElement {
    const div = document.createElement('div');
    div.textContent = text;
    div.style.cssText = [
      'position:fixed',
      'pointer-events:none',
      'text-align:center',
      "font-family:var(--font-family-base)",
      'font-size:0.78rem',
      'letter-spacing:3px',
      'text-transform:uppercase',
      'color:rgba(255,255,255,0.72)',
      'text-shadow:0 0 8px rgba(0,0,0,0.6)',
      'will-change:transform,opacity',
    ].join(';');
    return div;
  }

  private buildLabel(name: string): HTMLDivElement {
    const div = document.createElement('div');
    div.style.cssText = [
      'position:fixed',
      'pointer-events:none',
      'display:flex',
      'align-items:center',
      'gap:0.6rem',
      'padding:0.4rem 1rem',
      'border-radius:999px',
      'background:rgba(8,13,28,0.92)',
      'border:1px solid rgba(245,200,74,0.55)',
      'box-shadow:0 0 18px rgba(245,200,74,0.35)',
      'white-space:nowrap',
      'will-change:transform,opacity',
    ].join(';');
    if (name) {
      const evolvedBadge = document.createElement('span');
      evolvedBadge.textContent = 'EVOLVED';
      evolvedBadge.style.cssText = [
        "font-family:var(--font-family-base)",
        'font-weight: 700',
        'font-size:0.95rem',
        'letter-spacing:3px',
        'color:#f5c84a',
        'text-shadow:0 0 8px rgba(245,200,74,0.7)',
      ].join(';');

      const nameSpan = document.createElement('span');
      nameSpan.textContent = name;
      nameSpan.style.cssText = [
        "font-family:var(--font-family-base)",
        'font-weight: 500',
        'font-size:0.9rem',
        'color:#fef3c7',
        'max-width:240px',
        'white-space:nowrap',
        'overflow:hidden',
        'text-overflow:ellipsis',
      ].join(';');

      div.appendChild(evolvedBadge);
      div.appendChild(nameSpan);
    }
    return div;
  }

  private noopController(): EvolutionController {
    const noop = () => Promise.resolve();
    return { commit: noop, reject: noop, dispose: () => {} };
  }

  /** Full-screen white flash at the collision moment. */
  private emitFlash(layer: HTMLElement): void {
    const flash = document.createElement('div');
    flash.style.cssText = 'position:fixed;inset:0;pointer-events:none;background:rgba(255,255,255,0.65);';
    layer.appendChild(flash);
    this.ctx.add(() => {
      gsap.timeline({ onComplete: () => flash.remove() })
        .fromTo(flash, { opacity: 0 }, { opacity: 1, duration: 0.06, ease: 'power2.in' })
        .to(flash, { opacity: 0, duration: 0.22, ease: 'power2.out' });
    });
  }

  /** Palette of confetti color pairs (inner / outer). */
  private readonly CONFETTI_COLORS: ReadonlyArray<readonly [string, string]> = [
    ['rgba(255,238,140,1)', 'rgba(255,200,40,0.75)'],
    ['rgba(255,255,255,1)', 'rgba(255,255,255,0.75)'],
    ['rgba(244,114,182,1)', 'rgba(236,72,153,0.75)'],
    ['rgba(96,165,250,1)', 'rgba(59,130,246,0.75)'],
    ['rgba(167,139,250,1)', 'rgba(139,92,246,0.75)'],
    ['rgba(110,231,183,1)', 'rgba(34,197,94,0.75)'],
  ];

  private emitConfetti(rect: DOMRect, layer: HTMLElement, count: number, scale: number): void {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const baseDist = Math.max(80, Math.min(rect.width, rect.height) * 0.95) * scale;

    for (let i = 0; i < count; i++) {
      const baseAngle = (i / count) * Math.PI * 2;
      const angleJitter = (Math.random() - 0.5) * 0.45;
      const distance = baseDist + (Math.random() - 0.3) * 90 * scale;
      const dx = Math.cos(baseAngle + angleJitter) * distance;
      const dy = Math.sin(baseAngle + angleJitter) * distance;

      const colorPair = this.CONFETTI_COLORS[i % this.CONFETTI_COLORS.length];
      const sp = this.buildConfettiParticle(cx, cy, colorPair);
      layer.appendChild(sp);

      this.ctx.add(() => {
        gsap.timeline({ onComplete: () => sp.remove() })
          .fromTo(
            sp,
            { x: 0, y: 0, scale: 0.4, opacity: 0, rotation: 0 },
            {
              x: dx,
              y: dy,
              scale: 1.0 + Math.random() * 0.8,
              opacity: 1,
              rotation: (Math.random() - 0.5) * 540,
              duration: 0.22,
              ease: 'power2.out',
            },
          )
          .to(sp, {
            x: dx * 1.35,
            y: dy * 1.35 + 36,
            scale: 0.15,
            opacity: 0,
            rotation: '+=180',
            duration: 0.52,
            ease: 'power2.in',
          });
      });
    }
  }

  private buildConfettiParticle(
    cx: number,
    cy: number,
    colorPair: readonly [string, string],
  ): HTMLDivElement {
    const size = 6 + Math.random() * 10;
    const div = document.createElement('div');
    div.style.cssText = [
      'position:fixed',
      `left:${cx - size / 2}px`,
      `top:${cy - size / 2}px`,
      `width:${size}px`,
      `height:${size}px`,
      `border-radius:${Math.random() > 0.45 ? '50%' : '2px'}`,
      'pointer-events:none',
      'will-change:transform,opacity',
      `background:radial-gradient(circle,${colorPair[0]} 0%,${colorPair[1]} 65%,rgba(0,0,0,0) 100%)`,
      `box-shadow:0 0 12px 3px ${colorPair[1]}`,
    ].join(';');
    return div;
  }

  private emitShockwaveRing(rect: DOMRect, layer: HTMLElement): void {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const baseSize = Math.max(rect.width, rect.height);
    const ring = document.createElement('div');
    ring.style.cssText = [
      'position:fixed',
      `left:${cx - baseSize / 2}px`,
      `top:${cy - baseSize / 2}px`,
      `width:${baseSize}px`,
      `height:${baseSize}px`,
      'border-radius:50%',
      'border:3px solid rgba(255,238,140,1)',
      'box-shadow:0 0 28px 8px rgba(255,232,140,0.85),inset 0 0 28px 6px rgba(255,232,140,0.65)',
      'pointer-events:none',
      'will-change:transform,opacity',
    ].join(';');
    layer.appendChild(ring);

    this.ctx.add(() => {
      gsap.timeline({ onComplete: () => ring.remove() })
        .fromTo(ring, { scale: 0.25, opacity: 0 }, { scale: 0.85, opacity: 1, duration: 0.06, ease: 'power1.out' })
        .to(ring, { scale: 2.6, opacity: 0, borderWidth: '1px', duration: 0.4, ease: 'power2.out' });
    });
  }
}
