export interface Friend {
  id: number;
  username: string;
  status: 'online' | 'in-game' | 'away' | 'offline';
  avatarInitials: string;
}

export interface FriendRequest {
  id: number;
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
