import { Injectable, inject, signal } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';
import { GameAction, GameEvent, GameStateDTO } from './game.models';
import { GameService } from './game.service';

export interface DamageEventVM {
  tick: number;
  attackerId: string;
  defenderId: string;
  finalDamage: number;
  baseDamage: number;
  weaknessApplied: boolean;
  resistanceApplied: boolean;
  direct: boolean;
}

export interface AttackDeclaredVM {
  attackerId: string;
  defenderId: string;
  attackName: string;
  at: number;
}

@Injectable({ providedIn: 'root' })
export class WebSocketService {
  private readonly gameService = inject(GameService);

  private client: Client | null = null;
  private activeGameId: number | null = null;

  private readonly _state = signal<GameStateDTO | null>(null);
  readonly state = this._state.asReadonly();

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

  private _damageTick = 0;

  connect(gameId: number): void {
    if (this.client?.active) {
      this.disconnect();
    }
    this._state.set(null);
    this._lastEvent.set(null);
    this._events.set([]);
    this.activeGameId = gameId;
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.client!.subscribe(
          `/topic/game/${gameId}`,
          (msg: IMessage) => this.handleEvent(JSON.parse(msg.body) as GameEvent)
        );
        this.client!.subscribe(
          '/user/queue/game',
          (msg: IMessage) => this.handleEvent(JSON.parse(msg.body) as GameEvent)
        );
      },
      onDisconnect: () => {
        if (this.activeGameId !== null) {
          this.gameService
            .getState(this.activeGameId)
            .subscribe((s) => this._state.set(s));
        }
      },
      reconnectDelay: 5000,
    });

    this.client.activate();
  }

  disconnect(): void {
    this.client?.deactivate();
    this.client = null;
    this.activeGameId = null;
  }

  sendAction(gameId: number, action: GameAction): void {
    if (!this.client?.active) return;
    this.client.publish({
      destination: `/app/game/${gameId}/action`,
      body: JSON.stringify(action),
    });
  }

  setState(state: GameStateDTO): void {
    this._state.set(state);
  }

  private handleEvent(event: GameEvent): void {
    this._lastEvent.set(event);
    this._events.update((events) => [...events, event]);

    // Surface combat events to UI signals *before* refreshing state, so animation
    // triggers fire even if state refresh is racing with them.
    if (event.eventType === 'DAMAGE_DEALT') {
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
      });
    } else if (event.eventType === 'ATTACK_DECLARED') {
      const p = event.payload ?? {};
      this._lastAttackDeclared.set({
        attackerId: String(p['attackerId'] ?? ''),
        defenderId: String(p['defenderId'] ?? ''),
        attackName: String(p['attackName'] ?? ''),
        at: Date.now(),
      });
    }

    const current = this._state();
    if (current === null) return;

    switch (event.eventType) {
      case 'GAME_START':
      case 'TURN_START':
      case 'POKEMON_PLAYED':
      case 'POKEMON_EVOLVED':
      case 'ENERGY_ATTACHED':
      case 'ENERGY_DISCARDED':
      case 'TRAINER_PLAYED':
      case 'ABILITY_USED':
      case 'RETREAT':
      case 'ATTACK_DECLARED':
      case 'DAMAGE_DEALT':
      case 'POKEMON_KO':
      case 'PRIZE_AVAILABLE':
      case 'PRIZE_TAKEN':
      case 'ACTIVE_REPLACEMENT_REQUIRED':
      case 'ACTIVE_REPLACED':
      case 'STATUS_APPLIED':
      case 'STATUS_REMOVED':
      case 'STATUS_BLOCKED':
      case 'BETWEEN_TURNS_DAMAGE':
      case 'COIN_FLIP':
      case 'MULLIGAN':
      case 'PRIZES_SET':
      case 'SUDDEN_DEATH_START':
      case 'GAME_OVER':
      case 'GAME_CONCEDED':
      case 'TURN_TIMEOUT':
      case 'RECONNECT_SUCCESS':
      case 'RECONNECT_FAILED':
      case 'CARD_DRAWN':
        if (this.activeGameId !== null) {
          this.gameService
            .getState(this.activeGameId)
            .subscribe((s) => this._state.set(s));
        }
        break;
      default:
        break;
    }
  }
}
