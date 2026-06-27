import { Injectable, effect, inject, signal } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';
import { GameEvent, GameStateDTO } from './game.models';
import { GameService } from './game.service';
import { PendingActionService } from '../services/pending-action.service';
import { OptimisticGameStore } from '../services/optimistic-game-store.service';
import { AudioService } from '../../../shared/services/audio.service';
import { EMPTY, Subscription, catchError, exhaustMap, timer } from 'rxjs';

export interface DamageEventVM {
  tick: number;
  attackerId: string;
  defenderId: string;
  finalDamage: number;
  baseDamage: number;
  weaknessApplied: boolean;
  resistanceApplied: boolean;
  direct: boolean;
  selfDamage: boolean;
  /** 'CONFUSION' | 'RECOIL' | 'FLIP_TAILS_SELF_DAMAGE' — empty when selfDamage is false. */
  selfDamageCause: string;
}

export interface AttackDeclaredVM {
  /** Monotonic counter so component-side effects can dedup. */
  tick: number;
  attackerId: string;
  defenderId: string;
  attackName: string;
  at: number;
}

export interface KoEventVM {
  /** Monotonic counter so consumers can react to each KO even with identical payloads. */
  tick: number;
  targetInstanceId: string;
  ownerId: number;
  prizesToTake: number;
}

export interface StatusTickVM {
  /** Monotonic counter so consumers can react to each tick even with identical payloads. */
  tick: number;
  targetInstanceId: string;
  /** 'POISONED' | 'BURNED' (POISONED ticks every between-turns; BURNED only on tails). */
  source: string;
  /** 0 for BURNED-heads safe outcome; positive otherwise. */
  amount: number;
}

export interface StatusAppliedVM {
  tick: number;
  targetInstanceId: string;
  /** 'POISONED' | 'BURNED' | 'PARALYZED' | 'ASLEEP' | 'CONFUSED'. */
  condition: string;
}

export interface HealEventVM {
  /** Monotonic counter so components can react to each heal even on identical payloads. */
  tick: number;
  pokemonInstanceId: string;
  amount: number;
}

@Injectable({ providedIn: 'root' })
export class WebSocketService {
  private readonly gameService = inject(GameService);
  private readonly pendingAction = inject(PendingActionService);
  private readonly optimisticStore = inject(OptimisticGameStore);
  private readonly audioService = inject(AudioService);

  private client: Client | null = null;
  private activeGameId: number | null = null;
  private fallbackResyncSub: Subscription | null = null;

  /**
   * Frente B — Game state lives in OptimisticGameStore now. This signal is a
   * passthrough so existing consumers (`wsService.state()`) keep working while
   * the store decides whether to expose raw server state or apply optimistic
   * overlays on top.
   */
  readonly state = this.optimisticStore.state;

  private readonly _lastEvent = signal<GameEvent | null>(null);
  readonly lastEvent = this._lastEvent.asReadonly();

  private readonly _events = signal<GameEvent[]>([]);
  readonly events = this._events.asReadonly();

  /**
   * Last DAMAGE_DEALT event with a monotonically-increasing `tick` so consumers
   * can react to *each* hit, even if two hits in a row have identical payloads.
   * Components subscribe via effect() to trigger shake/flash/floater animations.
   */
  private readonly _lastDamage = signal<DamageEventVM | null>(null);
  readonly lastDamage = this._lastDamage.asReadonly();

  private readonly _lastAttackDeclared = signal<AttackDeclaredVM | null>(null);
  readonly lastAttackDeclared = this._lastAttackDeclared.asReadonly();

  private readonly _lastKO = signal<KoEventVM | null>(null);
  readonly lastKO = this._lastKO.asReadonly();

  private readonly _lastStatusTick = signal<StatusTickVM | null>(null);
  readonly lastStatusTick = this._lastStatusTick.asReadonly();

  private readonly _lastStatusApplied = signal<StatusAppliedVM | null>(null);
  readonly lastStatusApplied = this._lastStatusApplied.asReadonly();

  private readonly _lastHeal = signal<HealEventVM | null>(null);
  readonly lastHeal = this._lastHeal.asReadonly();

  private _damageTick = 0;
  private _koTick = 0;
  private _statusTickCounter = 0;
  private _attackTick = 0;
  private _statusAppliedCounter = 0;
  private _healTick = 0;

  constructor() {
    // Frente B + C safety net — if a pending action gets auto-cancelled because
    // no STATE_SYNC/ACTION_REJECTED arrived within the timeout, also drop the
    // matching optimistic overlay so the UI doesn't show a phantom prediction.
    effect(() => {
      const txId = this.pendingAction.autoCancelled();
      if (txId) {
        this.optimisticStore.rollback(txId);
        console.warn('[WebSocketService] auto-cancelled pending action', txId);
        // Resync with the BE so any missed state mutations are recovered.
        if (this.activeGameId !== null) {
          this.gameService
            .getState(this.activeGameId)
            .subscribe((s) => this.optimisticStore.setServerState(s));
        }
      }
    });
  }

  connect(gameId: number): void {
    if (this.client?.active) {
      this.disconnect();
    }
    this.optimisticStore.setServerState(null);
    this.optimisticStore.clearAllOverlays();
    this._lastEvent.set(null);
    this._events.set([]);
    this.activeGameId = gameId;
    this.startFallbackResync(gameId);
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';

    // Bootstrap the board immediately. Waiting for STOMP before the first GET
    // leaves the UI on placeholders whenever the WebSocket handshake is slow.
    // If a STATE_SYNC wins the race, keep that newer server state.
    this.gameService.getState(gameId).subscribe({
      next: (state) => {
        if (this.activeGameId === gameId && this.optimisticStore.state() === null) {
          this.optimisticStore.setServerState(state);
        }
      },
      error: (error) => {
        console.warn('[WebSocketService] initial state bootstrap failed', error);
      },
    });

    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.stopFallbackResync();
        this.client!.subscribe(
          `/topic/game/${gameId}`,
          (msg: IMessage) => this.handleEvent(JSON.parse(msg.body) as GameEvent)
        );
        this.client!.subscribe(
          '/user/queue/game',
          (msg: IMessage) => this.handleEvent(JSON.parse(msg.body) as GameEvent)
        );

        // Frente A — fetch initial state once after subscribing. STATE_SYNC keeps it
        // fresh from now on; this HTTP call covers the case where the client missed
        // events emitted before its subscription was active.
        this.gameService
          .getState(gameId)
          .subscribe((s) => this.optimisticStore.setServerState(s));
      },
      onDisconnect: () => {
        // Frente C — release any in-flight pending so a momentary disconnect
        // doesn't leave the UI locked forever.
        this.pendingAction.cancel();
        // Frente B — drop any optimistic overlays; the reconnect fetches fresh state.
        this.optimisticStore.clearAllOverlays();
        if (this.activeGameId !== null) {
          this.startFallbackResync(this.activeGameId);
          this.gameService
            .getState(this.activeGameId)
            .subscribe((s) => this.optimisticStore.setServerState(s));
        }
      },
      onWebSocketClose: () => {
        if (this.activeGameId !== null) this.startFallbackResync(this.activeGameId);
      },
      onStompError: (frame) => {
        console.error('[WS Game] STOMP error', frame);
        if (this.activeGameId !== null) this.startFallbackResync(this.activeGameId);
      },
      reconnectDelay: 5000,
    });

    this.client.activate();
  }

  disconnect(): void {
    const client = this.client;
    this.client = null;
    this.activeGameId = null;
    this.stopFallbackResync();
    void client?.deactivate();
  }

  /**
   * Keeps the board usable when STOMP cannot connect (for example, a LAN origin
   * rejected during the SockJS handshake). It stops as soon as STOMP connects
   * and restarts after an unexpected socket close.
   */
  private startFallbackResync(gameId: number): void {
    if (this.fallbackResyncSub && !this.fallbackResyncSub.closed) return;
    this.fallbackResyncSub = timer(0, 2000).pipe(
      exhaustMap(() => this.gameService.getState(gameId).pipe(
        catchError((error) => {
          console.warn('[WebSocketService] fallback state resync failed', error);
          return EMPTY;
        }),
      )),
    ).subscribe((state) => {
      if (this.activeGameId === gameId) this.optimisticStore.setServerState(state);
    });
  }

  private stopFallbackResync(): void {
    this.fallbackResyncSub?.unsubscribe();
    this.fallbackResyncSub = null;
  }

  setState(state: GameStateDTO): void {
    this.optimisticStore.setServerState(state);
  }

  private handleEvent(event: GameEvent): void {
    // Defensa por sesión cruzada: el canal privado /user/queue/game enruta por
    // USUARIO, no por partida. Si un STATE_SYNC (o cualquier evento) tardío de
    // una partida anterior llega después de que el cliente cambió a otra, no
    // debe pisar el state actual. El topic público /topic/game/{id} ya es por
    // partida, pero igual chequeamos por consistencia. Bug reproducido en
    // bugCodemon.mov: dos partidas del mismo usuario fusionando boards.
    if (this.activeGameId !== null
        && event.gameId !== undefined
        && event.gameId !== null
        && event.gameId !== this.activeGameId) {
      // Logear para diagnóstico — si esto se ve seguido, hay bots zombies en BE.
      console.warn(
        '[WebSocketService] dropping cross-game event',
        { incoming: event.gameId, active: this.activeGameId, type: event.eventType }
      );
      return;
    }

    // Frente A — STATE_SYNC carries the sanitized GameStateDTO in the payload.
    // It is enqueued like any other event; GameBoard applies it from the
    // EventSequencer so state mutations do not overtake combat animations.
    // Frente C — STATE_SYNC may also echo the txId of the originating action so the
    // pending lock can be released.
    // Frente B — when a txId is present, the sequenced STATE_SYNC also commits
    // the matching optimistic overlay in favor of the real server state.
    if (event.eventType === 'STATE_SYNC') {
      const next = event.payload?.['state'] as GameStateDTO | undefined;
      // Cinturón y tirantes: el state dentro del payload trae su propio gameId.
      // Si por alguna razón llegó hasta acá un evento sin event.gameId pero con
      // payload.state.gameId distinto, lo descartamos también.
      if (next && this.activeGameId !== null && next.gameId !== this.activeGameId) {
        console.warn(
          '[WebSocketService] dropping STATE_SYNC payload from foreign game',
          { payloadGameId: next.gameId, active: this.activeGameId }
        );
        return;
      }
    }

    this._lastEvent.set(event);
    this._events.update((events) => [...events, event]);

    // Frente B — BE rejected the action (validation failed): drop the overlay,
    // release the pending lock, and surface the reason. ACTION_REJECTED is private.
    if (event.eventType === 'ACTION_REJECTED') {
      const txId = event.payload?.['txId'] as string | undefined;
      if (txId) {
        this.optimisticStore.rollback(txId);
        this.pendingAction.reject(txId);
      }
      return;
    }

    // Combat / status signals are surfaced by the EventSequencer-aware
    // `applyXxx()` setters below, NOT here — that way child-component
    // animations don't get clobbered when several events arrive in the same
    // microtick (e.g. ATTACK_DECLARED + DAMAGE_DEALT + POKEMON_KO in one batch).
    // Semantic events (POKEMON_PLAYED, TURN_START, etc.) no longer trigger a state
    // refetch — the STATE_SYNC published by the BE right after carries the new state.
  }

  /** Called by the EventSequencer so state changes land after their animations. */
  applyStateSync(event: GameEvent): void {
    const next = event.payload?.['state'] as GameStateDTO | undefined;
    if (next) {
      this.optimisticStore.setServerState(next);
      // Release the heavy GameStateDTO after applying — the state lives in the
      // store now. Without this, every STATE_SYNC event kept in _events and
      // _sequencedEvents would retain a full board snapshot indefinitely.
      if (event.payload) delete event.payload['state'];
    }
    const txId = event.payload?.['txId'] as string | undefined;
    if (txId) {
      this.optimisticStore.commit(txId);
      this.pendingAction.commit(txId);
    }
  }

  /** Called by the EventSequencer dispatch for ATTACK_DECLARED. */
  applyAttackDeclared(event: GameEvent): void {
    const p = event.payload ?? {};
    this._attackTick++;
    this._lastAttackDeclared.set({
      tick: this._attackTick,
      attackerId: String(p['attackerId'] ?? ''),
      defenderId: String(p['defenderId'] ?? ''),
      attackName: String(p['attackName'] ?? ''),
      at: Date.now(),
    });
  }

  applyDamage(event: GameEvent): void {
    const p = event.payload ?? {};
    this._damageTick++;
    this._lastDamage.set({
      tick: this._damageTick,
      attackerId: String(p['attackerId'] ?? ''),
      defenderId: String(p['defenderId'] ?? ''),
      finalDamage: Number(p['finalDamage'] ?? 0),
      baseDamage: Number(p['baseDamage'] ?? 0),
      weaknessApplied: Boolean(p['weaknessApplied']),
      resistanceApplied: Boolean(p['resistanceApplied']),
      direct: Boolean(p['direct']),
      selfDamage: Boolean(p['selfDamage']),
      selfDamageCause: String(p['selfDamageCause'] ?? ''),
    });
  }

  applyKO(event: GameEvent): void {
    const p = event.payload ?? {};
    this._koTick++;
    this._lastKO.set({
      tick: this._koTick,
      targetInstanceId: String(p['targetInstanceId'] ?? ''),
      ownerId: Number(p['ownerId'] ?? 0),
      prizesToTake: Number(p['prizesToTake'] ?? 0),
    });
    const koSfx = this.audioService.pickWeighted([
      { src: '/audio/anime-ahh-special-sfx-ko.mp3',    weight: 3  },
      { src: '/audio/golpe-campana-special-sfx-ko.mp3', weight: 7  },
      { src: '',                                        weight: 90 },
    ]);
    if (koSfx) this.audioService.playSfx(koSfx);
  }

  applyStatusTick(event: GameEvent): void {
    const p = event.payload ?? {};
    this._statusTickCounter++;
    this._lastStatusTick.set({
      tick: this._statusTickCounter,
      targetInstanceId: String(p['targetInstanceId'] ?? ''),
      source: String(p['source'] ?? ''),
      amount: Number(p['amount'] ?? 0),
    });
  }

  applyStatusApplied(event: GameEvent): void {
    const p = event.payload ?? {};
    this._statusAppliedCounter++;
    this._lastStatusApplied.set({
      tick: this._statusAppliedCounter,
      targetInstanceId: String(p['targetInstanceId'] ?? ''),
      condition: String(p['condition'] ?? ''),
    });
  }

  applyHeal(event: GameEvent): void {
    const p = event.payload ?? {};
    this._healTick++;
    this._lastHeal.set({
      tick: this._healTick,
      pokemonInstanceId: String(p['pokemonInstanceId'] ?? ''),
      amount: Number(p['amount'] ?? 0),
    });
  }
}
