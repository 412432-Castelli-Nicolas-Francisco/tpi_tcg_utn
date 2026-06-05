import { Injectable, OnDestroy } from '@angular/core';
import { gsap } from 'gsap';

export interface EvolutionController {
  /** Plays the "transformation reveal" outro and disposes the overlay. */
  commit(): Promise<void>;
  /** Plays the "rejection" shake-and-dim outro and disposes the overlay. */
  reject(): Promise<void>;
  /** Tears down the overlay without playing any outro (defensive cleanup). */
  dispose(): void;
}

const LAYER_ID = 'card-flight-layer';

/**
 * Mounts a glow + pulse overlay on top of a Pokémon slot while an EVOLVE_POKEMON
 * action is in flight to the BE. The build-up runs unconditionally; the caller
 * triggers the commit (successful evolution) or reject (BE refused) outro once
 * the BE's verdict arrives. The overlay lives on the global card-flight layer
 * so it is independent of Angular's render tree — re-renders triggered by the
 * incoming STATE_SYNC do not affect it.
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

  start(targetEl: HTMLElement): EvolutionController {
    if (this.reducedMotion) return this.noopController();

    const layer = document.getElementById(LAYER_ID);
    if (!layer) return this.noopController();

    const rect = targetEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return this.noopController();

    const overlay = this.buildOverlay(rect);
    layer.appendChild(overlay);

    let disposed = false;
    let buildupTl: gsap.core.Timeline | null = null;

    // Lift the target slot upward via the CSS variable --evolve-lift-y, which
    // both bench-zone and active-pokemon include in their transform. Preserves
    // the existing 3D tilt because the variable composes inside the transform.
    // Uses back.out for a slight overshoot above -30 so the rise feels "punchy"
    // instead of smoothly braking. fromTo with explicit starting value because
    // GSAP can't reliably read a CSS variable that only exists in a var()
    // fallback — without an explicit start, the tween may snap instead of
    // interpolating.
    gsap.set(targetEl, { '--evolve-lift-y': '0px' });
    this.ctx.add(() => {
      gsap.fromTo(
        targetEl,
        { '--evolve-lift-y': '0px' },
        {
          '--evolve-lift-y': '-30px',
          duration: 0.36,
          ease: 'back.out(2.1)',
        },
      );
    });

    this.ctx.add(() => {
      buildupTl = gsap.timeline();
      buildupTl.fromTo(
        overlay,
        { opacity: 0, scale: 0.55 },
        { opacity: 1, scale: 1.0, duration: 0.32, ease: 'power2.out' },
      );
      // Hold at peak with a soft pulse until commit/reject is invoked.
      buildupTl.to(overlay, {
        scale: 1.06,
        duration: 0.6,
        ease: 'sine.inOut',
        yoyo: true,
        repeat: -1,
      });
    });

    /**
     * Settle the lift back down. For commits we use a "casino" elastic.out
     * with a brief victory-hover hold so the evolved Pokémon wobbles into a
     * slight elevation before settling — feels like a coin landing. For
     * rejects/dispose we use a fast power2.inOut to clear the lift quickly.
     */
    const settleLift = (mode: 'casino' | 'fast') => {
      this.ctx.add(() => {
        if (mode === 'fast') {
          gsap.to(targetEl, {
            '--evolve-lift-y': '0px',
            duration: 0.28,
            ease: 'power2.inOut',
          });
          return;
        }
        // Casino settle: elastic drop to a slight elevation, hold the
        // "victory pose" briefly, then ease back to baseline. fromTo on
        // the first step makes the elastic start explicit.
        gsap.timeline()
          .fromTo(
            targetEl,
            { '--evolve-lift-y': '-30px' },
            {
              '--evolve-lift-y': '-6px',
              duration: 0.72,
              ease: 'elastic.out(1, 0.42)',
            },
          )
          .to(targetEl, {
            '--evolve-lift-y': '-6px',
            duration: 0.6, // hold the victory pose
          })
          .to(targetEl, {
            '--evolve-lift-y': '0px',
            duration: 0.32,
            ease: 'sine.inOut',
          });
      });
    };

    const dispose = () => {
      if (disposed) return;
      disposed = true;
      buildupTl?.kill();
      overlay.remove();
      // Defensive: ensure the lift variable is reset if disposed mid-animation.
      gsap.set(targetEl, { '--evolve-lift-y': '0px' });
    };

    return {
      commit: () =>
        new Promise<void>(resolve => {
          if (disposed) {
            resolve();
            return;
          }
          buildupTl?.kill();

          // "Casino" reveal — four parallel layers + a delayed second confetti
          // burst, all running in parallel with the main flash on the overlay.
          // Total duration ~700ms; combined with the 320ms buildup keeps the
          // whole evolution under 1.1s for a snappy-but-grand feel.
          this.emitLightBeam(rect, layer);
          this.emitShockwaveRing(rect, layer);
          this.emitConfetti(rect, layer, 24, 1.0);
          // Second smaller burst with a slight delay reads as a double bang.
          gsap.delayedCall(0.18, () => {
            if (!disposed) this.emitConfetti(rect, layer, 14, 0.7);
          });

          // Settle the lift with the casino sequence — elastic drop to a
          // slight victory hover, hold, then ease back to baseline.
          settleLift('casino');

          // Flash white + grow, then fade. While the flash is at peak, the
          // underlying slot DOM has already been swapped to the new sprite by
          // the STATE_SYNC, so the fade reveals it cleanly.
          gsap.timeline({
            onComplete: () => {
              overlay.remove();
              disposed = true;
              resolve();
            },
          })
            .to(overlay, {
              opacity: 1,
              scale: 1.3,
              filter: 'blur(1px) brightness(1.9)',
              duration: 0.12,
              ease: 'power2.in',
            })
            .to(overlay, {
              opacity: 0,
              scale: 1.55,
              filter: 'blur(4px) brightness(1.0)',
              duration: 0.55,
              ease: 'power2.out',
            });
        }),

      reject: () =>
        new Promise<void>(resolve => {
          if (disposed) {
            resolve();
            return;
          }
          buildupTl?.kill();
          settleLift('fast');
          // Shake + redden the glow then dim. The card-flight back to the hand
          // is fired in parallel by the caller; they end at roughly the same time.
          gsap.timeline({
            onComplete: () => {
              overlay.remove();
              disposed = true;
              resolve();
            },
          })
            .to(overlay, {
              background:
                'radial-gradient(circle at 50% 50%, rgba(255,80,80,0.85) 0%, rgba(220,40,40,0.55) 40%, rgba(220,40,40,0) 70%)',
              boxShadow:
                '0 0 28px 14px rgba(255,80,80,0.70), inset 0 0 26px rgba(255,80,80,0.50)',
              duration: 0.08,
              ease: 'power1.out',
            })
            .to(overlay, {
              keyframes: [
                { x: '-=6' },
                { x: '+=12' },
                { x: '-=12' },
                { x: '+=12' },
                { x: '-=6' },
              ],
              duration: 0.24,
              ease: 'power1.inOut',
            })
            .to(
              overlay,
              {
                opacity: 0,
                scale: 0.9,
                duration: 0.18,
                ease: 'power2.in',
              },
              '-=0.05',
            );
        }),

      dispose,
    };
  }

  ngOnDestroy(): void {
    this.ctx.revert();
  }

  private buildOverlay(rect: DOMRect): HTMLDivElement {
    const div = document.createElement('div');
    div.style.position = 'fixed';
    div.style.left = `${rect.left}px`;
    div.style.top = `${rect.top}px`;
    div.style.width = `${rect.width}px`;
    div.style.height = `${rect.height}px`;
    div.style.pointerEvents = 'none';
    div.style.borderRadius = '8px';
    div.style.transformOrigin = 'center center';
    div.style.willChange = 'transform, opacity, filter';
    div.style.background =
      'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.92) 0%, rgba(255,236,170,0.62) 40%, rgba(255,236,170,0) 70%)';
    div.style.boxShadow =
      '0 0 32px 14px rgba(255,232,140,0.70), inset 0 0 30px rgba(255,255,255,0.65)';
    div.style.filter = 'blur(2px)';
    return div;
  }

  private noopController(): EvolutionController {
    const noop = () => Promise.resolve();
    return { commit: noop, reject: noop, dispose: () => {} };
  }

  /** Palette of confetti color pairs (inner / outer). Mixed for casino vibes. */
  private readonly CONFETTI_COLORS: ReadonlyArray<readonly [string, string]> = [
    ['rgba(255,238,140,1)', 'rgba(255,200,40,0.75)'],   // gold
    ['rgba(255,255,255,1)', 'rgba(255,255,255,0.75)'],  // white
    ['rgba(244,114,182,1)', 'rgba(236,72,153,0.75)'],   // pink
    ['rgba(96,165,250,1)', 'rgba(59,130,246,0.75)'],    // blue
    ['rgba(167,139,250,1)', 'rgba(139,92,246,0.75)'],   // purple
    ['rgba(110,231,183,1)', 'rgba(34,197,94,0.75)'],    // emerald
  ];

  /**
   * Radial burst of multi-colour confetti particles. Particles expand outward
   * with rotation and randomised colour, then drift further out with gravity-
   * like Y bias as they fade. Each call is self-cleaning.
   *
   * @param scale  Multiplier on count and distance for the secondary smaller
   *               burst that's emitted right after the primary one.
   */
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
            y: dy * 1.35 + 36, // gravity drift on the outro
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
    div.style.position = 'fixed';
    div.style.left = `${cx - size / 2}px`;
    div.style.top = `${cy - size / 2}px`;
    div.style.width = `${size}px`;
    div.style.height = `${size}px`;
    // Mix circles and squares for a denser, less uniform burst.
    div.style.borderRadius = Math.random() > 0.45 ? '50%' : '2px';
    div.style.pointerEvents = 'none';
    div.style.willChange = 'transform, opacity';
    div.style.background = `radial-gradient(circle, ${colorPair[0]} 0%, ${colorPair[1]} 65%, rgba(0,0,0,0) 100%)`;
    div.style.boxShadow = `0 0 12px 3px ${colorPair[1]}`;
    return div;
  }

  /**
   * Expanding ring of golden light — a single "shockwave" pulse that overshoots
   * the slot boundary in 400ms. Reads as the energy releasing.
   */
  private emitShockwaveRing(rect: DOMRect, layer: HTMLElement): void {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const baseSize = Math.max(rect.width, rect.height);
    const ring = document.createElement('div');
    ring.style.position = 'fixed';
    ring.style.left = `${cx - baseSize / 2}px`;
    ring.style.top = `${cy - baseSize / 2}px`;
    ring.style.width = `${baseSize}px`;
    ring.style.height = `${baseSize}px`;
    ring.style.borderRadius = '50%';
    ring.style.border = '3px solid rgba(255,238,140,1)';
    ring.style.boxShadow =
      '0 0 28px 8px rgba(255,232,140,0.85), inset 0 0 28px 6px rgba(255,232,140,0.65)';
    ring.style.pointerEvents = 'none';
    ring.style.willChange = 'transform, opacity';
    layer.appendChild(ring);

    this.ctx.add(() => {
      gsap.timeline({ onComplete: () => ring.remove() })
        .fromTo(
          ring,
          { scale: 0.25, opacity: 0 },
          { scale: 0.85, opacity: 1, duration: 0.06, ease: 'power1.out' },
        )
        .to(ring, {
          scale: 2.6,
          opacity: 0,
          borderWidth: '1px',
          duration: 0.4,
          ease: 'power2.out',
        });
    });
  }

  /**
   * Vertical column of light shooting upward from the slot — a quick anime-
   * style summon beam. Uses mix-blend-mode: screen so it glows over whatever
   * is behind. 350ms total.
   */
  private emitLightBeam(rect: DOMRect, layer: HTMLElement): void {
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const beamW = rect.width * 0.75;
    const beamH = Math.max(280, rect.height * 2.4);

    const beam = document.createElement('div');
    beam.style.position = 'fixed';
    beam.style.left = `${cx - beamW / 2}px`;
    beam.style.top = `${cy - beamH}px`;
    beam.style.width = `${beamW}px`;
    beam.style.height = `${beamH}px`;
    beam.style.pointerEvents = 'none';
    beam.style.willChange = 'transform, opacity';
    beam.style.transformOrigin = 'center bottom';
    beam.style.background =
      'linear-gradient(to top, rgba(255,238,140,0.95) 0%, rgba(255,238,140,0.45) 40%, rgba(255,238,140,0) 100%)';
    beam.style.filter = 'blur(8px)';
    beam.style.mixBlendMode = 'screen';
    beam.style.borderRadius = '50% 50% 30% 30% / 30% 30% 10% 10%';
    layer.appendChild(beam);

    this.ctx.add(() => {
      gsap.timeline({ onComplete: () => beam.remove() })
        .fromTo(
          beam,
          { scaleY: 0.05, opacity: 0 },
          { scaleY: 1, opacity: 1, duration: 0.18, ease: 'power3.out' },
        )
        .to(beam, {
          opacity: 0,
          scaleY: 1.15,
          duration: 0.3,
          ease: 'power2.in',
        });
    });
  }
}
