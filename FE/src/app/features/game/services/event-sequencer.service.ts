import { Injectable, OnDestroy, signal } from '@angular/core';
import { GameEvent } from '../game-board/game.models';

export type EventDispatcher = (event: GameEvent) => Promise<void> | void;

/**
 * Global sequencer for incoming WS game events. The component pushes each
 * event with `enqueue()`; the sequencer drains the queue serially and `await`s
 * any Promise the dispatcher returns. Events whose dispatch returns void are
 * treated as fire-and-forget (sounds, particles) and don't hold the queue.
 *
 * This is the *single* consumer of the raw WS event stream for visual surfaces.
 * After each event finishes its visual dispatch (i.e. after the dispatcher's
 * Promise resolves), the sequencer publishes it on `sequencedEvents()` /
 * `lastSequencedEvent()`. Toast/summary surfaces (NotificationCenter,
 * BetweenTurnsSummary) subscribe there — not to `ws.events()` — so banners,
 * animations, toasts and summary entries all surface in the same global order.
 */
@Injectable({ providedIn: 'root' })
export class EventSequencerService implements OnDestroy {
  /** Safety net so a stuck overlay can't freeze the queue forever. */
  private static readonly DISPATCH_TIMEOUT_MS = 6000;

  private readonly queue: GameEvent[] = [];
  private running = false;
  private dispatcher: EventDispatcher | null = null;

  /** Cumulative log of events that have already played through the sequencer.
   *  Consumers use a cursor (`processedCount > length` resets to 0). */
  private readonly _sequencedEvents = signal<GameEvent[]>([]);
  readonly sequencedEvents = this._sequencedEvents.asReadonly();

  /** Last event published by the sequencer. Convenience for `lastEvent`-style
   *  consumers (BetweenTurnsSummary). */
  private readonly _lastSequencedEvent = signal<GameEvent | null>(null);
  readonly lastSequencedEvent = this._lastSequencedEvent.asReadonly();

  setDispatcher(fn: EventDispatcher | null): void {
    this.dispatcher = fn;
  }

  enqueue(event: GameEvent): void {
    this.queue.push(event);
    void this.drain();
  }

  reset(): void {
    this.queue.length = 0;
    this.running = false;
    this._sequencedEvents.set([]);
    this._lastSequencedEvent.set(null);
  }

  ngOnDestroy(): void {
    this.reset();
    this.dispatcher = null;
  }

  private async drain(): Promise<void> {
    if (this.running || !this.dispatcher) return;
    this.running = true;
    try {
      while (this.queue.length > 0) {
        const event = this.queue.shift()!;
        const dispatcher = this.dispatcher;
        if (!dispatcher) break;
        let result: Promise<void> | void;
        try {
          result = dispatcher(event);
        } catch {
          this.publish(event);
          continue;
        }
        if (result instanceof Promise) {
          await Promise.race([
            result.catch(() => {}),
            new Promise<void>((resolve) =>
              setTimeout(resolve, EventSequencerService.DISPATCH_TIMEOUT_MS),
            ),
          ]);
        }
        this.publish(event);
      }
    } finally {
      this.running = false;
    }
  }

  private publish(event: GameEvent): void {
    this._sequencedEvents.update((arr) => [...arr, event]);
    this._lastSequencedEvent.set(event);
  }
}
