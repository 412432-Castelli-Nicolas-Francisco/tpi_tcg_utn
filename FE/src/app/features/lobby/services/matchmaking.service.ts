import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, of, timer } from 'rxjs';
import { delay, take } from 'rxjs/operators';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';
import { GameService } from '../../game/game-board/game.service';
import { CreateGameResponse } from '../../game/game-board/game.models';
import {
  DifficultyLevel,
  MatchmakingEvent,
  MatchFoundData,
  OpponentJoinedData,
  QueueUpdateData,
  RoomCodeResponse,
} from '../models/matchmaking.models';

@Injectable({ providedIn: 'root' })
export class MatchmakingService {
  private readonly http = inject(HttpClient);
  private readonly gameService = inject(GameService);
  private readonly base = `${environment.apiUrl}/matchmaking`;

  private wsClient: Client | null = null;

  private readonly _events = signal<MatchmakingEvent | null>(null);
  readonly events = this._events.asReadonly();

  private readonly _pendingChallengeRoom = signal<string | null>(null);
  readonly pendingChallengeRoom = this._pendingChallengeRoom.asReadonly();

  activateChallengeRoom(roomCode: string): void {
    this._pendingChallengeRoom.set(roomCode);
    this.connectMatchmakingWs();
  }

  clearPendingChallengeRoom(): void {
    this._pendingChallengeRoom.set(null);
  }

  startPve(deckId: number, difficulty: DifficultyLevel): Observable<CreateGameResponse> {
    return this.gameService.createGame({
      deckId,
      matchType: 'PVE',
      botDifficulty: 'EASY',
    });
  }

  findMatch(deckId: number): Observable<void> {
    if (environment.useMocks) {
      this.scheduleMockQueueEvents();
      return of(undefined).pipe(delay(environment.mockDelayMs));
    }
    this.connectMatchmakingWs();
    return this.http.post<void>(`${this.base}/ranked/queue`, { deckId });
  }

  cancelSearch(): Observable<void> {
    if (environment.useMocks) {
      return of(undefined).pipe(delay(environment.mockDelayMs));
    }
    return this.http.delete<void>(`${this.base}/ranked/queue`);
  }

  createRoom(deckId: number): Observable<RoomCodeResponse> {
    if (environment.useMocks) {
      this.scheduleMockOpponentJoin();
      return of({ code: 'ABC123' }).pipe(delay(environment.mockDelayMs));
    }
    this.connectMatchmakingWs();
    return this.http.post<RoomCodeResponse>(`${environment.apiUrl}/rooms`, { deckId });
  }

  joinRoom(code: string, deckId: number): Observable<CreateGameResponse> {
    if (environment.useMocks) {
      return of({ gameId: 998, matchType: 'ROOM', status: 'ACTIVE' }).pipe(
        delay(environment.mockDelayMs)
      );
    }
    return this.http.post<CreateGameResponse>(`${environment.apiUrl}/rooms/${code}/join`, { deckId });
  }

  disconnectWs(): void {
    this.wsClient?.deactivate();
    this.wsClient = null;
  }

  private connectMatchmakingWs(): void {
    if (this.wsClient?.active) return;
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';

    this.wsClient = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.wsClient!.subscribe('/user/queue/matchmaking', (msg: IMessage) => {
          this._events.set(JSON.parse(msg.body) as MatchmakingEvent);
        });
      },
      reconnectDelay: 5000,
    });

    this.wsClient.activate();
  }

  private scheduleMockQueueEvents(): void {
    timer(1000)
      .pipe(take(1))
      .subscribe(() => {
        const update: MatchmakingEvent = {
          eventType: 'queue_position_update',
          data: { position: 1, estimatedWaitTime: 30 } satisfies QueueUpdateData,
        };
        this._events.set(update);
      });

    timer(4000)
      .pipe(take(1))
      .subscribe(() => {
        const found: MatchmakingEvent = {
          eventType: 'match_found',
          data: {
            gameId: 999,
            opponent: { username: 'BotPvP', rank: 'Silver' },
          } satisfies MatchFoundData,
        };
        this._events.set(found);
      });
  }

  private scheduleMockOpponentJoin(): void {
    timer(6000)
      .pipe(take(1))
      .subscribe(() => {
        const joined: MatchmakingEvent = {
          eventType: 'opponent_joined',
          data: { gameId: 998 } satisfies OpponentJoinedData,
        };
        this._events.set(joined);
      });
  }
}
