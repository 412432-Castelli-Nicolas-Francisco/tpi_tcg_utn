import { Injectable, OnDestroy, signal } from '@angular/core';

export interface CoinFlipOverlayState {
  result: 'HEADS' | 'TAILS';
  winnerPlayerId: number;
}

/**
 * Controller for the coin-flip overlay. The board template binds to
 * `currentFlip()`; when the inner component finishes its animation it calls
 * `dismiss()` which clears the signal and resolves the Promise returned by
 * `showAndWait()`. That promise is what the EventSequencer awaits to keep the
 * coin flip in sequence with the GAME_START banner.
 */
@Injectable({ providedIn: 'root' })
export class CoinFlipOverlayService implements OnDestroy {
  private static readonly TIMEOUT_MS = 5000;

  readonly currentFlip = signal<CoinFlipOverlayState | null>(null);

  private resolver: (() => void) | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;

  showAndWait(state: CoinFlipOverlayState): Promise<void> {
    this.clearTimer();
    this.resolveCurrent();
    return new Promise<void>((resolve) => {
      this.resolver = resolve;
      this.timeout = setTimeout(() => {
        this.timeout = null;
        this.resolveCurrent();
        this.currentFlip.set(null);
      }, CoinFlipOverlayService.TIMEOUT_MS);
      this.currentFlip.set(state);
    });
  }

  dismiss(): void {
    this.clearTimer();
    this.currentFlip.set(null);
    this.resolveCurrent();
  }

  reset(): void {
    this.clearTimer();
    this.currentFlip.set(null);
    this.resolveCurrent();
  }

  ngOnDestroy(): void {
    this.reset();
  }

  private clearTimer(): void {
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
  }

  private resolveCurrent(): void {
    const r = this.resolver;
    this.resolver = null;
    r?.();
  }
}
