import { Injectable, computed, signal } from '@angular/core';
import { GameStateDTO } from '../game-board/game.models';

/**
 * Frente B — A pure function that, given the current state, returns the predicted
 * next state after the user's action is hypothetically applied.
 *
 * Predictors are best-effort: they only need to match the happy path. When the
 * authoritative STATE_SYNC arrives from the BE, the overlay is dropped and the
 * server state takes over — any divergence self-corrects.
 */
export type Predictor = (state: GameStateDTO) => GameStateDTO;

interface Overlay {
  txId: string;
  predictor: Predictor;
}

/**
 * Frente B — Holds the authoritative server state plus a stack of optimistic
 * overlays. Exposes an effective `state` that is `serverState` with all pending
 * overlays applied in order.
 *
 * Lifecycle of an optimistic action:
 *   1. UI dispatches → `applyOptimistic(txId, predictor)` pushes an overlay.
 *   2. UI re-renders against the predicted state — feels instantaneous.
 *   3. BE acks → `STATE_SYNC` arrives → `setServerState(s)` replaces server state.
 *      `commit(txId)` removes the matching overlay; the predicted change is now
 *      baked into the real server state.
 *   4. If BE rejects → `rollback(txId)` drops the overlay without changing server state.
 *
 * If a second optimistic action is dispatched while the first is in flight, both
 * overlays stack. When the first commits, the second still applies on top of the
 * new server state.
 */
@Injectable({ providedIn: 'root' })
export class OptimisticGameStore {
  private readonly _serverState = signal<GameStateDTO | null>(null);
  private readonly _overlays = signal<Overlay[]>([]);

  /** Effective state: server state with all pending optimistic overlays applied. */
  readonly state = computed<GameStateDTO | null>(() => {
    const base = this._serverState();
    if (base === null) return null;
    const overlays = this._overlays();
    if (overlays.length === 0) return base;
    let acc = base;
    for (const ov of overlays) {
      try {
        acc = ov.predictor(acc);
      } catch (err) {
        // A buggy predictor must not corrupt the state. Log and skip.
        console.warn('[OptimisticGameStore] predictor threw, skipping overlay', ov.txId, err);
      }
    }
    return acc;
  });

  /** Raw server state (no overlays). Useful for debugging / telemetry. */
  readonly serverState = this._serverState.asReadonly();

  /** Number of in-flight overlays (>0 means optimism is currently active). */
  readonly pendingCount = computed(() => this._overlays().length);

  /** Called by WebSocketService whenever the BE sends a fresh GameStateDTO. */
  setServerState(state: GameStateDTO | null): void {
    this._serverState.set(state);
  }

  /** Push a predicted delta. The same txId is later used to commit or roll back. */
  applyOptimistic(txId: string, predictor: Predictor): void {
    this._overlays.update((arr) => [...arr, { txId, predictor }]);
  }

  /** Server confirmed: drop this overlay (its effect is now in server state). */
  commit(txId: string): void {
    this._overlays.update((arr) => arr.filter((o) => o.txId !== txId));
  }

  /** Server rejected (or HTTP error): drop this overlay without committing. */
  rollback(txId: string): void {
    this._overlays.update((arr) => arr.filter((o) => o.txId !== txId));
  }

  /** Clear every overlay — used on disconnect to avoid stale predictions. */
  clearAllOverlays(): void {
    this._overlays.set([]);
  }
}
