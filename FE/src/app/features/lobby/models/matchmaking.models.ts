export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type MatchmakingMode = 'pve' | 'ranked' | 'private' | null;

export interface MatchmakingEvent {
  eventType: string;
  data: unknown;
}

export interface MatchFoundData {
  gameId: number;
  opponent: { username: string; rank?: string };
}

export interface QueueUpdateData {
  position: number;
  estimatedWaitTime: number;
}

export interface RoomCodeResponse {
  code: string;
}

export interface OpponentJoinedData {
  gameId: number;
}

export interface ModeCard {
  id: MatchmakingMode;
  title: string;
  description: string;
  icon: string;
}
