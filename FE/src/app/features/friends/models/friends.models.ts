export interface Friend {
  id: number;
  username: string;
  status: 'online' | 'playing' | 'in-game' | 'away' | 'offline';
  avatarInitials: string;
  avatarUrl: string | null;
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
