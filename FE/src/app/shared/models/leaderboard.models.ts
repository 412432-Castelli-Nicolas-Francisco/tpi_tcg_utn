export interface LeaderboardEntry {
  rank: number;
  userId: number;
  username: string;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  skillRating: number;
  league?: string;
}

export interface LeaderboardPage {
  content: LeaderboardEntry[];
  totalElements: number;
  totalPages: number;
  number: number;
}

export interface UserStats {
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  skillRating: number;
  rankingPoints: number;
  league?: string;
}

export interface RecentGame {
  opponentUsername: string;
  result: 'WIN' | 'LOSS' | 'DRAW';
  date: string;
  matchType: string;
}
