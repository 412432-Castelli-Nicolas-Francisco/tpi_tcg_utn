import { Injectable, OnDestroy } from '@angular/core';
import { gsap } from 'gsap';

export interface FlyCardToBenchOpts {
  /** Origin rectangle in viewport coordinates (where the user released the drag). */
  fromRect: DOMRect;
  /** Destination DOM element (the empty bench slot). Its current bounding rect is the target. */
  toElement: HTMLElement;
  /** Image URL rendered inside the flying clone. */
  cardImageUrl: string;
}

const LAYER_ID = 'card-flight-layer';
const DURATION_S = 0.26;
const EASE = 'power2.out';

/**
 * Animates a card "flying" from the drop point of a drag to the centre of a destination zone
 * using a fixed-position DOM clone on a dedicated overlay layer.
 *
 * The clone is independent from Angular's render tree, so re-renders triggered while the
 * flight is in progress (optimistic state updates, STATE_SYNC) do not affect it.
 */
@Injectable({ providedIn: 'root' })
export class CardFlightService implements OnDestroy {
  private readonly ctx = gsap.context(() => {});
  private reducedMotion = false;

  constructor() {
    const mm = gsap.matchMedia();
    mm.add('(prefers-reduced-motion: reduce)', () => {
      this.reducedMotion = true;
      return () => {
        this.reducedMotion = false;
      };
    });
  }

  flyCardToBench(opts: FlyCardToBenchOpts): Promise<void> {
    const toRect = opts.toElement.getBoundingClientRect();
    if (toRect.width === 0 || toRect.height === 0) return Promise.resolve();
    return this.flyCardToRect({
      fromRect: opts.fromRect,
      toRect,
      cardImageUrl: opts.cardImageUrl,
    });
  }

  /**
   * Arc flight: same idea as flyCardToRect, but the clone follows a 2-segment
   * parabolic path with an apex above the linear midpoint. Used for draws,
   * energy attachments, prize-take flights where a "lift then drop" arc feels
   * physically natural.
   */
  flyCardArc(opts: {
    fromRect: DOMRect;
    toRect: DOMRect;
    cardImageUrl: string;
    /** How high above the midpoint the apex sits, in CSS pixels. */
    arcPeakPx?: number;
    durationS?: number;
    /** If true, adds a quick scale-punch (×1.06 → ×1) after landing for tactile feel. */
    landingBounce?: boolean;
  }): Promise<void> {
    if (this.reducedMotion) return Promise.resolve();
    const layer = document.getElementById(LAYER_ID);
    if (!layer) return Promise.resolve();
    const { fromRect, toRect } = opts;
    if (toRect.width === 0 || toRect.height === 0 || fromRect.width === 0) return Promise.resolve();

    return new Promise<void>(resolve => {
      const clone = this.buildClone(opts.cardImageUrl, fromRect);
      layer.appendChild(clone);

      const finalScale = toRect.width / fromRect.width;
      const midScale = (1 + finalScale) / 2;
      const midX = (fromRect.left + toRect.left) / 2;
      const midY = (fromRect.top + toRect.top) / 2 - (opts.arcPeakPx ?? 110);
      const duration = opts.durationS ?? 0.55;

      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        clone.remove();
        resolve();
      };

      this.ctx.add(() => {
        gsap.set(clone, {
          x: fromRect.left,
          y: fromRect.top,
          scale: 1,
          rotation: 0,
          force3D: true,
        });
        const tl = gsap.timeline({ onComplete: settle, onInterrupt: settle });
        tl.to(clone, {
            x: midX,
            y: midY,
            scale: midScale,
            rotation: -8,
            duration: duration * 0.55,
            ease: 'sine.out',
          })
          .to(clone, {
            x: toRect.left,
            y: toRect.top,
            scale: finalScale,
            rotation: 0,
            duration: duration * 0.45,
            ease: 'sine.in',
          });
        if (opts.landingBounce) {
          tl.to(clone, { scale: finalScale * 1.06, duration: 0.06, ease: 'power2.out' })
            .to(clone, { scale: finalScale,         duration: 0.08, ease: 'power2.in' });
        }
      });
    });
  }

  /**
   * Generic flight: animates a card clone from one rect to another. Used by
   * flyCardToBench and by the evolution-reject path (target slot → hand).
   */
  flyCardToRect(opts: {
    fromRect: DOMRect;
    toRect: DOMRect;
    cardImageUrl: string;
    durationS?: number;
    ease?: string;
  }): Promise<void> {
    if (this.reducedMotion) return Promise.resolve();

    const layer = document.getElementById(LAYER_ID);
    if (!layer) return Promise.resolve();

    const toRect = opts.toRect;
    if (toRect.width === 0 || toRect.height === 0) return Promise.resolve();

    return new Promise<void>(resolve => {
      const clone = this.buildClone(opts.cardImageUrl, opts.fromRect);
      layer.appendChild(clone);

      const scale = toRect.width / opts.fromRect.width;

      let settled = false;
      const settle = () => {
        if (settled) return;
        settled = true;
        clone.remove();
        resolve();
      };

      this.ctx.add(() => {
        // Position the clone at the drop point via GSAP so it tracks the starting transform.
        gsap.set(clone, {
          x: opts.fromRect.left,
          y: opts.fromRect.top,
          scale: 1,
          rotation: 0,
          force3D: true,
        });

        // Tween to the target slot's top-left; with transform-origin top-left and the
        // matching scale, the clone's bounding box ends exactly on top of the slot.
        gsap.to(clone, {
          x: toRect.left,
          y: toRect.top,
          scale,
          duration: opts.durationS ?? DURATION_S,
          ease: opts.ease ?? EASE,
          onComplete: settle,
          onInterrupt: settle,
        });
      });
    });
  }

  ngOnDestroy(): void {
    this.ctx.revert();
  }

  private buildClone(imageUrl: string, fromRect: DOMRect): HTMLImageElement {
    const img = document.createElement('img');
    img.className = 'card-flight-clone';
    img.src = imageUrl;
    img.alt = '';
    img.draggable = false;
    img.style.width = `${fromRect.width}px`;
    img.style.height = `${fromRect.height}px`;
    return img;
  }
}
