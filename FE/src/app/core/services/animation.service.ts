import { Injectable, signal, DestroyRef, inject, effect } from '@angular/core';
import gsap from 'gsap';

@Injectable({ providedIn: 'root' })
export class AnimationService {
  private readonly destroyRef = inject(DestroyRef);

  readonly isMotionReduced = signal(false);

  private readonly mediaQuery: MediaQueryList;

  constructor() {
    this.mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.isMotionReduced.set(this.mediaQuery.matches);

    const handler = (e: MediaQueryListEvent): void => {
      this.isMotionReduced.set(e.matches);
    };
    this.mediaQuery.addEventListener('change', handler);

    this.destroyRef.onDestroy(() => {
      this.mediaQuery.removeEventListener('change', handler);
    });
  }

  timeline(vars?: gsap.TimelineVars): gsap.core.Timeline {
    return gsap.timeline({
      autoRemoveChildren: true,
      ...vars,
    });
  }

  fromTo(
    target: gsap.TweenTarget,
    fromVars: gsap.TweenVars,
    toVars: gsap.TweenVars,
  ): gsap.core.Tween {
    if (this.isMotionReduced()) {
      return gsap.set(target, { ...toVars });
    }
    return gsap.fromTo(target, fromVars, toVars);
  }

  to(target: gsap.TweenTarget, vars: gsap.TweenVars): gsap.core.Tween {
    if (this.isMotionReduced()) {
      const endVars = { ...vars };
      delete endVars.duration;
      delete endVars.ease;
      delete endVars.delay;
      return gsap.set(target, endVars);
    }
    return gsap.to(target, vars);
  }

  set(target: gsap.TweenTarget, vars: gsap.TweenVars): gsap.core.Tween {
    return gsap.set(target, vars);
  }

  kill(timeline: gsap.core.Timeline | null): void {
    if (timeline) {
      timeline.kill();
    }
  }

  killTweensOf(target: gsap.TweenTarget): void {
    gsap.killTweensOf(target);
  }
}
