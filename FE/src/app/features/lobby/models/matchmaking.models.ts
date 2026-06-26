export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';
export type MatchmakingMode = 'pve' | 'ranked' | 'private' | null;

export type MatchmakingEventType =
  | 'QUEUE_POSITION_UPDATE'
  | 'QUEUE_TIMEOUT'
  | 'MATCH_FOUND'
  | 'ROOM_STATE_CHANGED'
  | 'ROOM_READY'
  | 'ROOM_CANCELLED'
  | 'ROOM_EXPIRED';

export interface MatchmakingEvent<T = unknown> {
  eventType: MatchmakingEventType;
  timestamp?: string;
  payload: T;
}

export interface MatchFoundData {
  gameId: number;
  opponent: {
    userId: number;
    username: string;
    rating: number | null;
    league?: string | null;
  };
}

export interface QueueUpdateData {
  position: number;
  estimatedWaitTime: number;
}

export interface QueueStatusResponse {
  queued: boolean;
  position: number;
  secondsWaiting: number;
  gameId: number | null;
  matched: boolean;
  opponentUsername?: string | null;
  opponentRating?: number | null;
  opponentLeague?: string | null;
}

export interface RoomMember {
  userId: number;
  ready: boolean;
}

export interface RoomResponse {
  roomId: number;
  code: string;
  status: 'WAITING' | 'ACTIVE' | 'FINISHED' | 'EXPIRED';
  expiresAt: string;
  gameId: number | null;
  members: RoomMember[];
}

export interface ModeCard {
  id: MatchmakingMode;
  title: string;
  imageUrl: string;
  mobileImageUrl: string;
}
