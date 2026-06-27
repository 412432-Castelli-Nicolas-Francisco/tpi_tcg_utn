import { Injectable, OnDestroy, signal } from '@angular/core';

export type CoinFace = 'HEADS' | 'TAILS';
export type CoinFlipVariant = 'large' | 'small';

export interface CoinFlipOverlayState {
  /** 'large' for the FIRST_TURN cinematic; 'small' for in-match attack/status flips. */
  variant: CoinFlipVariant;
  /** Single-flip result. Mutually exclusive with `results` (use one). */
  result?: CoinFace;
  /** Multi-flip ordered results. When length > 1 the coin spins N times. */
  results?: readonly CoinFace[];
  /** Only meaningful for FIRST_TURN — drives the "you won / opponent won" copy. */
  winnerPlayerId?: number | null;
  /** FIRST_TURN only — face assigned to each player (player1=HEADS, player2=TAILS). */
  myFace?: CoinFace | null;
  opponentFace?: CoinFace | null;

  /** Pre-translated strings (take precedence over keys). */
  headerText?: string | null;
  subtitleText?: string | null;
  /** Or i18n keys + params resolved by the translate pipe. */
  headerKey?: string | null;
  subtitleKey?: string | null;
  headerParams?: Record<string, unknown> | null;
  subtitleParams?: Record<string, unknown> | null;
}

/**
 * Controller for the coin-flip overlay. The board template binds to
 * `currentFlip()`; when the inner component finishes its animation it calls
 * `dismiss()` which clears the signal and resolves the Promise returned by
 * `showAndWait()`. That promise is what the EventSequencer awaits to keep the
 * coin flip in sequence with the surrounding events.
 *
 * Timeout sits just under the sequencer's 6 s dispatch cap so a stuck overlay
 * can't deadlock the queue. Multi-flip sequences (up to ~10 coins) are timed
 * to fit inside this window — see CoinFlipOverlayComponent.runFlipSequence.
 */
@Injectable({ providedIn: 'root' })
export class CoinFlipOverlayService implements OnDestroy {
  private static readonly TIMEOUT_MS = 5800;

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
