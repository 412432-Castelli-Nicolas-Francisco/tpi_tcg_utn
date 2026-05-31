import { Injectable, inject, signal } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';
import { GameAction, GameEvent, GameStateDTO } from './game.models';
import { GameService } from './game.service';

@Injectable({ providedIn: 'root' })
export class WebSocketService {
  private readonly gameService = inject(GameService);

  private client: Client | null = null;
  private activeGameId: number | null = null;

  private readonly _state = signal<GameStateDTO | null>(null);
  readonly state = this._state.asReadonly();

  private readonly _lastEvent = signal<GameEvent | null>(null);
  readonly lastEvent = this._lastEvent.asReadonly();

  connect(gameId: number): void {
    if (this.client?.active) {
      this.disconnect();
    }
    this._state.set(null);
    this._lastEvent.set(null);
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
    const current = this._state();
    if (current === null) return;

    switch (event.eventType) {
      case 'GAME_START':
      case 'TURN_START':
      case 'POKEMON_PLAYED':
      case 'POKEMON_EVOLVED':
      case 'ENERGY_ATTACHED':
      case 'TRAINER_PLAYED':
      case 'ABILITY_USED':
      case 'RETREAT':
      case 'ATTACK_DECLARED':
      case 'DAMAGE_DEALT':
      case 'POKEMON_KO':
      case 'PRIZE_AVAILABLE':
      case 'PRIZE_TAKEN':
      case 'ACTIVE_REPLACEMENT_REQUIRED':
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
