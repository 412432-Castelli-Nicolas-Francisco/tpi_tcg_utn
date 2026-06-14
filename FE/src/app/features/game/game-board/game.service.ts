import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  ActiveGameResponse,
  CreateGameRequest,
  CreateGameResponse,
  GameAction,
  GameActionResult,
  GameStateDTO,
} from './game.models';

@Injectable({ providedIn: 'root' })
export class GameService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/games`;

  readonly activeGame = signal<ActiveGameResponse | null>(null);

  loadActiveGame(): void {
    this.http.get<ActiveGameResponse | null>(`${this.base}/me/active`).subscribe({
      next: (game) => this.activeGame.set(game),
      error: () => this.activeGame.set(null),
    });
  }

  clearActiveGame(): void {
    this.activeGame.set(null);
  }

  createGame(req: CreateGameRequest): Observable<CreateGameResponse> {
    return this.http.post<CreateGameResponse>(this.base, req);
  }

  getMyActiveGame(): Observable<ActiveGameResponse | null> {
    return this.http.get<ActiveGameResponse | null>(`${this.base}/me/active`);
  }

  getState(gameId: number): Observable<GameStateDTO> {
    return this.http.get<GameStateDTO>(`${this.base}/${gameId}/state`);
  }

  processAction(gameId: number, action: GameAction): Observable<GameActionResult> {
    return this.http.post<GameActionResult>(`${this.base}/${gameId}/action`, action);
  }
}
