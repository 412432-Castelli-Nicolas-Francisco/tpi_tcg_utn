import { Injectable, inject } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../features/auth/shared/auth.service';
import { FriendRequestNotification } from '../../features/friends/models/friends.models';
import { FriendService } from './friend.service';

@Injectable({ providedIn: 'root' })
export class SocialNotificationService {
  private readonly friendService = inject(FriendService);

  private client: Client | null = null;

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
      },
      reconnectDelay: 5000,
    });

    this.client.activate();
  }

  disconnect(): void {
    this.client?.deactivate();
    this.client = null;
  }

  private handleMessage(msg: IMessage): void {
    const notification = JSON.parse(msg.body) as { eventType: string };

    if (notification.eventType === 'FRIEND_REQUEST_RECEIVED') {
      this.friendService.appendRequest(notification as FriendRequestNotification);
    }
  }
}
