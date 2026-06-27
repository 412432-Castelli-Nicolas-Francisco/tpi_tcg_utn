import { Injectable, OnDestroy, signal } from '@angular/core';

export interface MatchStartBannerState {
  firstSide: 'me' | 'opponent';
  turnNumber: number;
}

/**
 * Tiny controller for the GAME_START "DUEL!" banner. The game-board calls
 * `show()` exactly once per match (driven by the WS GAME_START event), and
 * the banner component reacts to `currentBanner()`. The banner emits its own
 * `done` when its timeline ends, which calls `acknowledge()` to clear the
 * signal. The hard timeout is a safety net for unmount races.
 */
@Injectable({ providedIn: 'root' })
export class MatchStartOverlayService implements OnDestroy {
  private static readonly TIMEOUT_MS = 4500;

  readonly currentBanner = signal<MatchStartBannerState | null>(null);

  private alreadyShown = false;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private resolver: (() => void) | null = null;

  show(state: MatchStartBannerState): void {
    if (this.alreadyShown) return;
    this.alreadyShown = true;
    this.currentBanner.set(state);
    this.timeout = setTimeout(() => {
      this.timeout = null;
      this.currentBanner.set(null);
      this.resolveCurrent();
    }, MatchStartOverlayService.TIMEOUT_MS);
  }

  /** Promise-based variant for the EventSequencer — resolves on acknowledge() or timeout. */
  showAndWait(state: MatchStartBannerState): Promise<void> {
    if (this.alreadyShown) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.resolver = resolve;
      this.show(state);
    });
  }

  acknowledge(): void {
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    this.currentBanner.set(null);
    this.resolveCurrent();
  }

  /** Reset for a fresh match (e.g. navigating from one game to another). */
  reset(): void {
    this.acknowledge();
    this.alreadyShown = false;
  }

  ngOnDestroy(): void {
    this.acknowledge();
  }

  private resolveCurrent(): void {
    const r = this.resolver;
    this.resolver = null;
    r?.();
  }
}
