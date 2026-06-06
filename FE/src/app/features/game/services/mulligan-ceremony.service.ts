import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { CardFlightService } from './card-flight.service';

export type MulliganSide = 'player' | 'opponent';

export interface MulliganCeremonyEvent {
  side: MulliganSide;
  count: number;
  extra: number;
}

interface PendingGroup {
  side: MulliganSide;
  count: number;
  extra: number;
}

interface CeremonyAnchors {
  myDeck: HTMLElement | null;
  oppDeck: HTMLElement | null;
  myHand: HTMLElement | null;
  oppHand: HTMLElement | null;
}

interface CeremonyCallbacks {
  onPlayerShuffle: (() => void) | null;
  onOpponentShuffle: (() => void) | null;
  onSound: (() => void) | null;
}

/**
 * Coordinates the full mulligan "ceremony": banner overlay + hand→deck card-back
 * flights + shuffle trigger + sound. Events arriving within DEBOUNCE_MS for the
 * same side are merged into a single ceremony (so 5 rapid silent-loop mulligans
 * show as "MULLIGAN ×5" once, not five 2.5s ceremonies back-to-back). When
 * both players need a mulligan in the same tick (silent path), ceremonies are
 * queued and played serially — player first, then opponent.
 *
 * The banner element itself is rendered by MulliganBannerComponent and reacts
 * to `currentBanner()`. It calls `acknowledgeBanner()` when its timeline ends.
 */
@Injectable({ providedIn: 'root' })
export class MulliganCeremonyService implements OnDestroy {
  private static readonly DEBOUNCE_MS = 220;
  private static readonly CARDS_TO_FLY = 5;
  private static readonly FLIGHT_STAGGER_MS = 65;
  private static readonly FLIGHT_DURATION_S = 0.55;
  private static readonly SHUFFLE_AFTER_MS = 700;
  /** Hard timeout if the banner component fails to call back (e.g. unmount). */
  private static readonly CEREMONY_TIMEOUT_MS = 4500;

  private readonly cardFlight = inject(CardFlightService);

  private readonly anchors: CeremonyAnchors = {
    myDeck: null,
    oppDeck: null,
    myHand: null,
    oppHand: null,
  };

  private readonly callbacks: CeremonyCallbacks = {
    onPlayerShuffle: null,
    onOpponentShuffle: null,
    onSound: null,
  };

  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingMy: PendingGroup | null = null;
  private pendingOpp: PendingGroup | null = null;

  private readonly queue: MulliganCeremonyEvent[] = [];
  private running = false;
  private bannerResolver: (() => void) | null = null;
  private bannerTimeout: ReturnType<typeof setTimeout> | null = null;
  private readonly flightTimers = new Set<ReturnType<typeof setTimeout>>();
  /** Resolvers waiting for the next full drain of the queue. */
  private readonly idleResolvers: Array<() => void> = [];

  /** Banner overlay reads this; null when no ceremony is in flight. */
  readonly currentBanner = signal<MulliganCeremonyEvent | null>(null);

  setAnchors(opts: Partial<CeremonyAnchors>): void {
    if (opts.myDeck !== undefined) this.anchors.myDeck = opts.myDeck;
    if (opts.oppDeck !== undefined) this.anchors.oppDeck = opts.oppDeck;
    if (opts.myHand !== undefined) this.anchors.myHand = opts.myHand;
    if (opts.oppHand !== undefined) this.anchors.oppHand = opts.oppHand;
  }

  setCallbacks(opts: Partial<CeremonyCallbacks>): void {
    if (opts.onPlayerShuffle !== undefined) this.callbacks.onPlayerShuffle = opts.onPlayerShuffle;
    if (opts.onOpponentShuffle !== undefined) this.callbacks.onOpponentShuffle = opts.onOpponentShuffle;
    if (opts.onSound !== undefined) this.callbacks.onSound = opts.onSound;
  }

  enqueue(event: MulliganCeremonyEvent): void {
    if (event.count <= 0) return;
    if (event.side === 'player') {
      this.pendingMy = this.mergeGroup(this.pendingMy, event);
    } else {
      this.pendingOpp = this.mergeGroup(this.pendingOpp, event);
    }
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = setTimeout(
      () => this.flushPending(),
      MulliganCeremonyService.DEBOUNCE_MS,
    );
  }

  /**
   * Same as `enqueue` but returns a Promise that resolves when the queue has
   * fully drained after this event has played. Used by the EventSequencer so
   * downstream events (GAME_START, COIN_FLIP, etc.) wait for the ceremony.
   */
  enqueueAndWait(event: MulliganCeremonyEvent): Promise<void> {
    if (event.count <= 0) return Promise.resolve();
    return new Promise<void>((resolve) => {
      this.idleResolvers.push(resolve);
      this.enqueue(event);
    });
  }

  /** Called by MulliganBannerComponent when its timeline ends. */
  acknowledgeBanner(): void {
    const resolver = this.bannerResolver;
    this.bannerResolver = null;
    if (this.bannerTimeout) {
      clearTimeout(this.bannerTimeout);
      this.bannerTimeout = null;
    }
    resolver?.();
  }

  reset(): void {
    if (this.debounceTimer) clearTimeout(this.debounceTimer);
    this.debounceTimer = null;
    this.pendingMy = null;
    this.pendingOpp = null;
    this.queue.length = 0;
    this.flightTimers.forEach(clearTimeout);
    this.flightTimers.clear();
    this.acknowledgeBanner();
    this.currentBanner.set(null);
    this.running = false;
    const resolvers = this.idleResolvers.splice(0);
    for (const r of resolvers) r();
  }

  ngOnDestroy(): void {
    this.reset();
  }

  private mergeGroup(existing: PendingGroup | null, incoming: MulliganCeremonyEvent): PendingGroup {
    if (!existing) {
      return { side: incoming.side, count: incoming.count, extra: incoming.extra };
    }
    return {
      side: incoming.side,
      count: existing.count + incoming.count,
      extra: Math.max(existing.extra, incoming.extra),
    };
  }

  private flushPending(): void {
    this.debounceTimer = null;
    if (this.pendingMy) {
      this.queue.push(this.pendingMy);
      this.pendingMy = null;
    }
    if (this.pendingOpp) {
      this.queue.push(this.pendingOpp);
      this.pendingOpp = null;
    }
    void this.drainQueue();
  }

  private async drainQueue(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      while (this.queue.length > 0) {
        const next = this.queue.shift()!;
        await this.playCeremony(next);
      }
    } finally {
      this.running = false;
      const resolvers = this.idleResolvers.splice(0);
      for (const r of resolvers) r();
    }
  }

  private playCeremony(event: MulliganCeremonyEvent): Promise<void> {
    return new Promise<void>(resolve => {
      this.callbacks.onSound?.();
      this.fireHandToDeckFlights(event.side);
      const shuffleTimer = setTimeout(() => {
        this.flightTimers.delete(shuffleTimer);
        const cb = event.side === 'player'
          ? this.callbacks.onPlayerShuffle
          : this.callbacks.onOpponentShuffle;
        cb?.();
      }, MulliganCeremonyService.SHUFFLE_AFTER_MS);
      this.flightTimers.add(shuffleTimer);

      this.bannerResolver = resolve;
      this.bannerTimeout = setTimeout(() => {
        this.bannerTimeout = null;
        this.currentBanner.set(null);
        const r = this.bannerResolver;
        this.bannerResolver = null;
        r?.();
      }, MulliganCeremonyService.CEREMONY_TIMEOUT_MS);

      // Setting the signal mounts the banner; its timeline runs and calls
      // acknowledgeBanner() which clears the signal and resolves this promise.
      this.currentBanner.set(event);
    }).then(() => {
      this.currentBanner.set(null);
    });
  }

  /**
   * Fires N staggered card-back arcs from the side's hand anchor toward the
   * side's deck anchor. Origin points are spread across the hand area so the
   * visual reads as "the whole hand" returning rather than a single stack.
   */
  private fireHandToDeckFlights(side: MulliganSide): void {
    const handEl = side === 'player' ? this.anchors.myHand : this.anchors.oppHand;
    const deckEl = side === 'player' ? this.anchors.myDeck : this.anchors.oppDeck;
    if (!handEl || !deckEl) return;

    const handRect = handEl.getBoundingClientRect();
    const deckRect = deckEl.getBoundingClientRect();
    if (handRect.width === 0 || deckRect.width === 0) return;

    const deckCardEl = deckEl.querySelector('.pile--deck .card-slot') as HTMLElement | null;
    const toRect = deckCardEl ? deckCardEl.getBoundingClientRect() : deckRect;

    const cardW = Math.max(56, toRect.width);
    const cardH = Math.max(78, toRect.height);
    const usableSpan = Math.max(0, handRect.width - cardW);
    const cards = MulliganCeremonyService.CARDS_TO_FLY;

    for (let i = 0; i < cards; i++) {
      const t = i / (cards - 1);
      const left = handRect.left + usableSpan * t;
      const top = handRect.top + handRect.height / 2 - cardH / 2;
      const fromRect = new DOMRect(left, top, cardW, cardH);

      const handle = setTimeout(() => {
        this.flightTimers.delete(handle);
        void this.cardFlight.flyCardArc({
          fromRect,
          toRect,
          cardImageUrl: '/card-back.png',
          arcPeakPx: 80,
          durationS: MulliganCeremonyService.FLIGHT_DURATION_S,
        });
      }, i * MulliganCeremonyService.FLIGHT_STAGGER_MS);
      this.flightTimers.add(handle);
    }
  }
}
