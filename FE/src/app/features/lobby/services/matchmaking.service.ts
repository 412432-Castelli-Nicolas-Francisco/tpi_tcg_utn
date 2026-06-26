import { Injectable, NgZone, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, filter, map, of, switchMap, take, throwError, timer } from 'rxjs';
import { delay, timeout } from 'rxjs/operators';
import { Client, IMessage, StompSubscription } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../auth/shared/auth.service';
import { GameService } from '../../game/game-board/game.service';
import { SettingsService } from '../../../shared/services/settings.service';
import { CreateGameResponse } from '../../game/game-board/game.models';
import {
  DifficultyLevel,
  MatchFoundData,
  MatchmakingEvent,
  QueueStatusResponse,
  QueueUpdateData,
  RoomResponse,
} from '../models/matchmaking.models';

@Injectable({ providedIn: 'root' })
export class MatchmakingService {
  private readonly http = inject(HttpClient);
  private readonly gameService = inject(GameService);
  private readonly settings = inject(SettingsService);
  private readonly ngZone = inject(NgZone);
  private readonly base = `${environment.apiUrl}/matchmaking`;

  private wsClient: Client | null = null;
  private readonly connected = new BehaviorSubject(false);
  private readonly activeRoomCodes = new Set<string>();
  private readonly roomSubscriptions = new Map<string, StompSubscription>();

  private readonly _events = signal<MatchmakingEvent | null>(null);
  readonly events = this._events.asReadonly();

  startPve(deckId: number, difficulty: DifficultyLevel): Observable<CreateGameResponse> {
    return this.gameService.createGame({
      deckId,
      matchType: 'PVE',
      botDifficulty: difficulty,
      language: this.settings.language(),
    });
  }

  findMatch(deckId: number): Observable<QueueStatusResponse> {
    if (environment.useMocks) {
      this.scheduleMockQueueEvents();
      return of({
        queued: true,
        position: 1,
        secondsWaiting: 0,
        gameId: null,
        matched: false,
      }).pipe(delay(environment.mockDelayMs));
    }
    return this.ensureConnected().pipe(
      switchMap(() =>
        this.http.post<QueueStatusResponse>(`${this.base}/queue`, { deckId })
      )
    );
  }

  cancelSearch(): Observable<void> {
    if (environment.useMocks) {
      return of(undefined).pipe(delay(environment.mockDelayMs));
    }
    return this.http.delete<void>(`${this.base}/queue`);
  }

  getQueueStatus(): Observable<QueueStatusResponse> {
    return this.ensureConnected().pipe(
      switchMap(() => this.http.get<QueueStatusResponse>(`${this.base}/status`))
    );
  }

  createRoom(deckId: number): Observable<RoomResponse> {
    if (environment.useMocks) {
      const room = this.mockRoom('ABC123', 1);
      return of(room).pipe(delay(environment.mockDelayMs));
    }
    return this.http
      .post<RoomResponse>(`${environment.apiUrl}/rooms`, { deckId })
      .pipe(switchMap((room) => this.watchRoom(room.code).pipe(map(() => room))));
  }

  joinRoom(code: string, deckId: number): Observable<RoomResponse> {
    const normalized = code.trim().toUpperCase();
    if (environment.useMocks) {
      return of(this.mockRoom(normalized, 2)).pipe(delay(environment.mockDelayMs));
    }
    return this.ensureConnected().pipe(
      switchMap(() =>
        this.http.post<RoomResponse>(
          `${environment.apiUrl}/rooms/${normalized}/join`,
          { deckId }
        )
      ),
      switchMap((room) => this.watchRoom(room.code).pipe(map(() => room)))
    );
  }

  markRoomReady(code: string): Observable<RoomResponse> {
    if (environment.useMocks) {
      const room = this.mockRoom(code, 2);
      room.members = room.members.map((member) => ({ ...member, ready: true }));
      room.status = 'ACTIVE';
      room.gameId = 998;
      return of(room).pipe(delay(environment.mockDelayMs));
    }
    return this.http.post<RoomResponse>(
      `${environment.apiUrl}/rooms/${code}/ready`,
      {}
    );
  }

  getRoom(code: string): Observable<RoomResponse> {
    return this.http.get<RoomResponse>(`${environment.apiUrl}/rooms/${code}`);
  }

  disconnectWs(): void {
    this.wsClient?.deactivate();
    this.wsClient = null;
    this.connected.next(false);
    this.roomSubscriptions.clear();
    this.activeRoomCodes.clear();
  }

  clearEvents(): void {
    this._events.set(null);
  }

  private watchRoom(code: string): Observable<void> {
    this.activeRoomCodes.add(code);
    return this.ensureConnected().pipe(
      map(() => {
        this.subscribeRoom(code);
        this.recoverRoom(code);
      })
    );
  }

  private ensureConnected(): Observable<void> {
    if (!this.wsClient) {
      this.connectMatchmakingWs();
    }
    return this.connected.pipe(
      filter(Boolean),
      take(1),
      timeout({
        each: 10_000,
        with: () => throwError(() => new Error('WebSocket connection timeout')),
      }),
      map(() => undefined)
    );
  }

  private connectMatchmakingWs(): void {
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';
    this.wsClient = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.wsClient!.subscribe('/user/queue/matchmaking', (message: IMessage) => {
          this.ngZone.run(() => this._events.set(JSON.parse(message.body) as MatchmakingEvent));
        });
        this.roomSubscriptions.clear();
        for (const code of this.activeRoomCodes) {
          this.subscribeRoom(code);
          this.recoverRoom(code);
        }
        this.connected.next(true);
        this.recoverQueueStatus();
      },
      onDisconnect: () => this.connected.next(false),
      onWebSocketClose: () => this.connected.next(false),
      onStompError: (frame) => console.error('[WS] STOMP error', frame),
      reconnectDelay: 5000,
    });
    this.wsClient.activate();
  }

  private subscribeRoom(code: string): void {
    if (!this.wsClient?.connected || this.roomSubscriptions.has(code)) return;
    const subscription = this.wsClient.subscribe(
      `/topic/room/${code}`,
      (message: IMessage) => {
        this.ngZone.run(() => this._events.set(JSON.parse(message.body) as MatchmakingEvent));
      }
    );
    this.roomSubscriptions.set(code, subscription);
  }

  private recoverRoom(code: string): void {
    this.getRoom(code).subscribe({
      next: (room) => {
        this._events.set({
          eventType: room.gameId ? 'ROOM_READY' : 'ROOM_STATE_CHANGED',
          payload: room,
        });
      },
      error: () => {
        this.activeRoomCodes.delete(code);
        this.roomSubscriptions.get(code)?.unsubscribe();
        this.roomSubscriptions.delete(code);
      },
    });
  }

  private recoverQueueStatus(): void {
    this.http.get<QueueStatusResponse>(`${this.base}/status`).subscribe({
      next: (status) => {
        if (status.matched && status.gameId !== null) {
          this._events.set({
            eventType: 'MATCH_FOUND',
            payload: {
              gameId: status.gameId,
              opponent: {
                userId: 0,
                username: status.opponentUsername ?? 'Opponent',
                rating: status.opponentRating ?? null,
                league: status.opponentLeague ?? null,
              },
            } satisfies MatchFoundData,
          });
        } else if (status.queued) {
          this._events.set({
            eventType: 'QUEUE_POSITION_UPDATE',
            payload: {
              position: status.position,
              estimatedWaitTime: status.secondsWaiting,
            } satisfies QueueUpdateData,
          });
        }
      },
    });
  }

  private scheduleMockQueueEvents(): void {
    timer(1000)
      .pipe(take(1))
      .subscribe(() => {
        this._events.set({
          eventType: 'QUEUE_POSITION_UPDATE',
          payload: { position: 1, estimatedWaitTime: 30 } satisfies QueueUpdateData,
        });
      });
    timer(4000)
      .pipe(take(1))
      .subscribe(() => {
        this._events.set({
          eventType: 'MATCH_FOUND',
          payload: {
            gameId: 999,
            opponent: { userId: 2, username: 'BotPvP', rating: 1200, league: 'SILVER' },
          } satisfies MatchFoundData,
        });
      });
  }

  private mockRoom(code: string, members: number): RoomResponse {
    return {
      roomId: 1,
      code,
      status: 'WAITING',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      gameId: null,
      members: Array.from({ length: members }, (_, index) => ({
        userId: index + 1,
        ready: false,
      })),
    };
  }
}
