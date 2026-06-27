import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { LeaderboardEntry, LeaderboardPage, UserStats, RecentGame } from '../models/leaderboard.models';

@Injectable({ providedIn: 'root' })
export class LeaderboardService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = environment.apiUrl;

  getLeaderboard(filter: 'pvp' | 'all', page: number, size: number): Observable<LeaderboardPage> {
    return this.http.get<LeaderboardPage>(
      `${this.apiUrl}/leaderboard?filter=${filter}&page=${page}&size=${size}`
    );
  }

  getMyEntry(filter: 'pvp' | 'all'): Observable<LeaderboardEntry | null> {
    return this.http
      .get<LeaderboardEntry>(`${this.apiUrl}/leaderboard/me?filter=${filter}`, { observe: 'response' })
      .pipe(map((res: HttpResponse<LeaderboardEntry>) => res.status === 204 ? null : res.body));
  }

  getUserStats(userId: number): Observable<UserStats> {
    return this.http.get<UserStats>(`${this.apiUrl}/users/${userId}/stats`);
  }

  getRecentGames(userId: number): Observable<RecentGame[]> {
    return this.http.get<RecentGame[]>(`${this.apiUrl}/users/${userId}/recent-games`);
  }
}
