import { Injectable, inject } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../features/auth/shared/auth.service';
import {
  FriendChallengeNotification,
  FriendRequestNotification,
  PresenceChangedNotification,
} from '../../features/friends/models/friends.models';
import { FriendService, OnlineStatus } from './friend.service';

const HEARTBEAT_INTERVAL_MS = 60_000;

@Injectable({ providedIn: 'root' })
export class SocialNotificationService {
  private readonly friendService = inject(FriendService);

  private client: Client | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;

  connect(): void {
    if (this.client?.active) return;

    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.client!.subscribe('/user/queue/social', (msg: IMessage) => {
          this.handleMessage(msg);
        });
        this.startHeartbeat();
      },
      onDisconnect: () => {
        this.stopHeartbeat();
      },
      reconnectDelay: 5000,
    });

    this.client.activate();
  }

  disconnect(): void {
    this.stopHeartbeat();
    this.client?.deactivate();
    this.client = null;
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.client?.active) {
        this.client.publish({ destination: '/app/presence/heartbeat' });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval !== null) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  private handleMessage(msg: IMessage): void {
    const notification = JSON.parse(msg.body) as { eventType: string };

    if (notification.eventType === 'FRIEND_REQUEST_RECEIVED') {
      this.friendService.appendRequest(notification as FriendRequestNotification);
      return;
    }

    if (notification.eventType === 'FRIEND_CHALLENGE') {
      this.friendService.appendInvitation(notification as FriendChallengeNotification);
      return;
    }

    if (notification.eventType === 'PRESENCE_CHANGED') {
      const n = notification as PresenceChangedNotification;
      const status: OnlineStatus =
        n.presenceStatus === 'ONLINE'  ? 'online'  :
        n.presenceStatus === 'PLAYING' ? 'playing' :
        'offline';
      this.friendService.updateFriendPresence(n.username, status);
    }
  }
}
