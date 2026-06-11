import { Injectable, OnDestroy, signal } from '@angular/core';

export interface TrainerPlayEvent {
  cardId: string;
  side: 'me' | 'opponent';
}

/**
 * Tiny queue + signal-driven controller for the Supporter played overlay.
 * Multiple plays in a burst (player + opponent in the same tick) are played
 * serially, never overlapping.
 *
 * Items are NOT fed here — they fire too frequently in a single turn to be
 * worth a 1.3s overlay each. Only Supporters get the full ceremony.
 */
@Injectable({ providedIn: 'root' })
export class TrainerPlayOverlayService implements OnDestroy {
  /** Safety net if the banner component never calls back. */
  private static readonly TIMEOUT_MS = 4000;

  readonly currentPlay = signal<TrainerPlayEvent | null>(null);

  private readonly queue: TrainerPlayEvent[] = [];
  private running = false;
  private resolver: (() => void) | null = null;
  private timeout: ReturnType<typeof setTimeout> | null = null;
  private readonly idleResolvers: Array<() => void> = [];

  enqueue(event: TrainerPlayEvent): void {
    if (!event.cardId) return;
    this.queue.push(event);
    void this.drain();
  }

  /**
   * Same as `enqueue` but returns a Promise that resolves once the queue is
   * fully drained after this event plays. Used by the EventSequencer to keep
   * supporter overlays from racing GAME_START / KO banners.
   */
  enqueueAndWait(event: TrainerPlayEvent): Promise<void> {
    if (!event.cardId) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.idleResolvers.push(resolve);
      this.enqueue(event);
    });
  }

  /** Called by the banner component when its timeline ends. */
  acknowledge(): void {
    const r = this.resolver;
    this.resolver = null;
    if (this.timeout) {
      clearTimeout(this.timeout);
      this.timeout = null;
    }
    r?.();
  }

  reset(): void {
    this.queue.length = 0;
    this.acknowledge();
    this.currentPlay.set(null);
    this.running = false;
    const resolvers = this.idleResolvers.splice(0);
    for (const r of resolvers) r();
  }

  ngOnDestroy(): void {
    this.reset();
  }

  private async drain(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length > 0) {
        const next = this.queue.shift()!;
        await this.playOne(next);
      }
    } finally {
      this.running = false;
      const resolvers = this.idleResolvers.splice(0);
      for (const r of resolvers) r();
    }
  }

  private playOne(event: TrainerPlayEvent): Promise<void> {
    return new Promise<void>((resolve) => {
      this.resolver = resolve;
      this.timeout = setTimeout(() => {
        this.timeout = null;
        this.currentPlay.set(null);
        const r = this.resolver;
        this.resolver = null;
        r?.();
      }, TrainerPlayOverlayService.TIMEOUT_MS);
      this.currentPlay.set(event);
    }).then(() => {
      this.currentPlay.set(null);
    });
  }
}
