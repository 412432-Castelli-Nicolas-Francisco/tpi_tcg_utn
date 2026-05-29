import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LeaderboardPage, UserStats, RecentGame } from '../models/leaderboard.models';

@Injectable({ providedIn: 'root' })
export class LeaderboardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getLeaderboard(filter: 'pvp' | 'all', page: number, size: number): Observable<LeaderboardPage> {
    return this.http.get<LeaderboardPage>(
      `${this.apiUrl}/leaderboard?filter=${filter}&page=${page}&size=${size}`
    );
  }

  getUserStats(userId: number): Observable<UserStats> {
    return this.http.get<UserStats>(`${this.apiUrl}/users/${userId}/stats`);
  }

  getRecentGames(userId: number): Observable<RecentGame[]> {
    return this.http.get<RecentGame[]>(`${this.apiUrl}/users/${userId}/recent-games`);
  }
}
