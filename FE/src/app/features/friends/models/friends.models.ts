export interface Friend {
  id: number;
  username: string;
  status: 'online' | 'in-game' | 'away' | 'offline';
  avatarInitials: string;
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
  online: boolean;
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
