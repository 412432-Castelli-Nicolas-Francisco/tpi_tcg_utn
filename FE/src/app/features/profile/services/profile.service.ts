import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface RecentGame {
  opponentUsername: string;
  result: 'WIN' | 'LOSS' | 'DRAW';
  date: string;
  matchType: string;
  deckName: string;
}

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  emailVerified: boolean;
  avatarUrl: string | null;
  createdAt: string;
  coinBalance: number;
  totalGames: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  skillRating: number;
  league: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'CRIMSON' | 'IRIDESCENT';
  rankingPoints: number;
  pointsToNextLeague: number;
  recentGames: RecentGame[];
}

export interface PublicProfile {
  username: string;
  avatarUrl: string | null;
  createdAt: string;
  wins: number;
  losses: number;
  winRate: number;
  skillRating: number;
  league: 'BRONZE' | 'SILVER' | 'GOLD' | 'DIAMOND' | 'CRIMSON' | 'IRIDESCENT';
}

@Injectable({ providedIn: 'root' })
export class ProfileService {
  private readonly http = inject(HttpClient);

  getMyProfile(): Observable<UserProfile> {
    return this.http.get<UserProfile>('/api/users/me/profile');
  }

  getPublicProfile(username: string): Observable<PublicProfile> {
    return this.http.get<PublicProfile>(`/api/users/${username}`);
  }

  updateUsername(username: string): Observable<unknown> {
    return this.http.patch('/api/users/me/username', { username });
  }

  updateAvatar(avatarDataUrl: string): Observable<void> {
    return this.http.patch<void>('/api/users/me/avatar', { avatarDataUrl });
  }
}
