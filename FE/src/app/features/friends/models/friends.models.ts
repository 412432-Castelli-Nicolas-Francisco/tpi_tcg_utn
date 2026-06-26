export type GameMode = 'pve' | 'ranked' | 'room';

export interface Friend {
  id: number;
  username: string;
  status: 'online' | 'playing' | 'in-game' | 'away' | 'offline';
  /** Set when status is 'in-game': which kind of match the friend is playing. */
  gameMode?: GameMode;
  avatarInitials: string;
  avatarUrl: string | null;
}

/**
 * Maps a backend `presenceStatus` to the FE-facing status + game mode.
 * Handles the per-mode labels (PLAYING_PVE / PLAYING_QUEUE / PLAYING_ROOM) and
 * the generic `PLAYING` fallback (in-game without a known mode).
 */
export function mapPresenceStatus(presenceStatus: string): Pick<Friend, 'status' | 'gameMode'> {
  switch (presenceStatus) {
    case 'ONLINE':        return { status: 'online' };
    case 'PLAYING':       return { status: 'in-game' };
    case 'PLAYING_PVE':   return { status: 'in-game', gameMode: 'pve' };
    case 'PLAYING_QUEUE': return { status: 'in-game', gameMode: 'ranked' };
    case 'PLAYING_ROOM':  return { status: 'in-game', gameMode: 'room' };
    default:              return { status: 'offline' };
  }
}

export interface FriendRequest {
  id: number;
  friendshipId: number;
  fromUsername: string;
  fromInitials: string;
  sentAt: string;
  isSeen: boolean;
}

export interface GameInvitation {
  id: number;
  fromUsername: string;
  fromInitials: string;
  mode: string;
  sentAt: string;
  isSeen: boolean;
}

export interface ApiFriendSummary {
  id: number;
  username: string;
  skillRating: number;
  presenceStatus: string;
  avatarUrl?: string | null;
}

export interface PresenceChangedNotification {
  eventType: 'PRESENCE_CHANGED';
  userId: number;
  username: string;
  presenceStatus: string;
}

export interface ApiFriendListItem {
  friendshipId: number;
  friend: ApiFriendSummary;
}

export interface ApiPendingRequestItem {
  friendshipId: number;
  from: ApiFriendSummary;
  sentAt: string;
}

export interface ApiPendingRequestsResponse {
  received: ApiPendingRequestItem[];
  sent: ApiPendingRequestItem[];
}

export interface FriendshipCreatedResponse {
  friendshipId: number;
  status: string;
}

export interface FriendRequestNotification {
  eventType: 'FRIEND_REQUEST_RECEIVED';
  friendshipId: number;
  from: ApiFriendSummary;
  sentAt: string;
}

export interface FriendRequestAcceptedNotification {
  eventType: 'FRIEND_REQUEST_ACCEPTED';
  friendshipId: number;
  from: ApiFriendSummary;
  sentAt: string;
}

export interface DirectMessage {
  id: number;
  friendshipId: number;
  senderId: number;
  senderUsername: string;
  content: string;
  createdAt: string;
}

export interface DirectMessageHistoryResponse {
  messages: DirectMessage[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface DirectMessageNotification {
  eventType: 'DIRECT_MESSAGE';
  message: DirectMessage;
}
