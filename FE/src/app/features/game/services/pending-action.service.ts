import { Injectable, computed, signal } from '@angular/core';
import { ActionType } from '../game-board/game.models';

export type PendingScope = 'global' | 'action' | 'target-specific';

export interface PendingAction {
  txId: string;
  actionType: ActionType;
  scope: PendingScope;
  startedAt: number;
}

/**
 * Frente C — Tracks the in-flight action so the UI can lock the relevant controls
 * until the BE confirms (a STATE_SYNC arrives with the matching txId) and surfaces
 * a "waiting for server" warning if it takes too long.
 *
 * The lock prevents double-submits and gives visual feedback during the round-trip
 * for actions that cannot be made optimistic (DECLARE_ATTACK, items with random
 * effects, etc.).
 */
@Injectable({ providedIn: 'root' })
export class PendingActionService {
  private static readonly WARN_AFTER_MS = 3000;
  private static readonly AUTO_CANCEL_AFTER_MS = 10000;

  private readonly _pending = signal<PendingAction | null>(null);
  readonly pending = this._pending.asReadonly();

  /** True when any action is in flight whose scope blocks UI controls. */
  readonly isLocked = computed(() => this._pending() !== null);

  private readonly _warnSlowNetwork = signal(false);
  readonly warnSlowNetwork = this._warnSlowNetwork.asReadonly();

  /** Set true when a pending action gets auto-cancelled by the safety timeout. */
  private readonly _autoCancelled = signal<string | null>(null);
  readonly autoCancelled = this._autoCancelled.asReadonly();

  private _warnHandle: ReturnType<typeof setTimeout> | null = null;
  private _autoCancelHandle: ReturnType<typeof setTimeout> | null = null;

  /**
   * Per-txId outcome listeners. Resolves to 'committed' when the matching
   * STATE_SYNC arrives, 'rejected' when ACTION_REJECTED arrives or an HTTP
   * failure path is taken, 'timeout' when the auto-cancel safety net fires.
   * Cleared after firing.
   */
  private readonly _outcomeListeners = new Map<
    string,
    (outcome: 'committed' | 'rejected' | 'timeout') => void
  >();

  begin(actionType: ActionType, scope: PendingScope = 'action'): string {
    const txId =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2)}`;

    this._pending.set({ txId, actionType, scope, startedAt: Date.now() });
    this._warnSlowNetwork.set(false);
    this._autoCancelled.set(null);
    this.armWarnTimeout(txId);
    this.armAutoCancelTimeout(txId);
    return txId;
  }

  resolve(txId: string): void {
    const current = this._pending();
    if (current && current.txId === txId) {
      this._pending.set(null);
      this._warnSlowNetwork.set(false);
      this.clearTimeouts();
    }
  }

  /** Release lock + signal a successful outcome to any awaiting caller. */
  commit(txId: string): void {
    this.resolve(txId);
    const listener = this._outcomeListeners.get(txId);
    if (listener) {
      this._outcomeListeners.delete(txId);
      listener('committed');
    }
  }

  /** Release lock + signal a rejection outcome to any awaiting caller. */
  reject(txId: string): void {
    this.resolve(txId);
    const listener = this._outcomeListeners.get(txId);
    if (listener) {
      this._outcomeListeners.delete(txId);
      listener('rejected');
    }
  }

  /**
   * Returns a promise that resolves once the action is committed, rejected, or
   * times out (whichever happens first). Callers use this to coordinate
   * latency-masking animations with the BE's verdict.
   */
  awaitOutcome(txId: string, timeoutMs = 12_000): Promise<'committed' | 'rejected' | 'timeout'> {
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        if (this._outcomeListeners.delete(txId)) resolve('timeout');
      }, timeoutMs);
      this._outcomeListeners.set(txId, (outcome) => {
        clearTimeout(timer);
        resolve(outcome);
      });
    });
  }

  /** Forced release — used on disconnect or explicit error. */
  cancel(): void {
    this._pending.set(null);
    this._warnSlowNetwork.set(false);
    this.clearTimeouts();
  }

  private armWarnTimeout(txId: string): void {
    if (this._warnHandle !== null) clearTimeout(this._warnHandle);
    this._warnHandle = setTimeout(() => {
      const current = this._pending();
      if (current && current.txId === txId) {
        this._warnSlowNetwork.set(true);
      }
    }, PendingActionService.WARN_AFTER_MS);
  }

  /**
   * Safety net — if a STATE_SYNC / ACTION_REJECTED is somehow lost the UI stays
   * locked forever. Auto-cancel after a generous timeout so the user can keep
   * playing; the next real STATE_SYNC will reconcile state with the BE.
   */
  private armAutoCancelTimeout(txId: string): void {
    if (this._autoCancelHandle !== null) clearTimeout(this._autoCancelHandle);
    this._autoCancelHandle = setTimeout(() => {
      const current = this._pending();
      if (current && current.txId === txId) {
        this._pending.set(null);
        this._warnSlowNetwork.set(false);
        this._autoCancelled.set(txId);
        this.clearTimeouts();
      }
    }, PendingActionService.AUTO_CANCEL_AFTER_MS);
  }

  private clearTimeouts(): void {
    if (this._warnHandle !== null) {
      clearTimeout(this._warnHandle);
      this._warnHandle = null;
    }
    if (this._autoCancelHandle !== null) {
      clearTimeout(this._autoCancelHandle);
      this._autoCancelHandle = null;
    }
  }
}
