import { Injectable, inject } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import { Router } from '@angular/router';
import SockJS from 'sockjs-client';
import { environment } from '../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../../features/auth/shared/auth.service';
import {
  DirectMessageNotification,
  FriendRequestNotification,
  PresenceChangedNotification,
} from '../../features/friends/models/friends.models';
import { ChatService } from './chat.service';
import { FriendService, OnlineStatus } from './friend.service';

const HEARTBEAT_INTERVAL_MS = 60_000;

/** Inactividad a partir de la cual el usuario pasa de "active" a "away" (ms). */
const IDLE_THRESHOLD_MS = 60_000;

type PresenceState = 'active' | 'away' | 'in_game';

@Injectable({ providedIn: 'root' })
export class SocialNotificationService {
  private readonly friendService = inject(FriendService);
  private readonly chatService = inject(ChatService);
  private readonly router = inject(Router);

  private client: Client | null = null;
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private lastActivity = Date.now();
  private activityBound = false;
  private readonly outbox: { destination: string; body: unknown }[] = [];

  connect(): void {
    if (this.client?.active) return;
    this.bindActivityTracking();

    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        console.log('[Social] STOMP connected');
        this.client!.subscribe('/user/queue/social', (msg: IMessage) => {
          this.handleMessage(msg);
        });
        this.client!.subscribe('/user/queue/errors', (msg: IMessage) => {
          console.error('[Social] server error frame', msg.body);
        });
        this.startHeartbeat();
        this.flushOutbox();
      },
      onDisconnect: () => {
        this.stopHeartbeat();
      },
      onStompError: (frame) =>
        console.error('[Social] STOMP error', frame.headers['message'], frame.body),
      onWebSocketError: (e) => console.error('[Social] WS error', e),
      onWebSocketClose: (e) => console.warn('[Social] WS closed', e?.code, e?.reason),
      reconnectDelay: 5000,
    });

    this.client.activate();
  }

  disconnect(): void {
    this.stopHeartbeat();
    this.client?.deactivate();
    this.client = null;
  }

  publish(destination: string, body: unknown): void {
    if (this.client?.connected) {
      this.client.publish({
        destination,
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
    } else {
      console.warn('[Social] WS sin conexión; encolando publish', {
        active: this.client?.active,
        connected: this.client?.connected,
      });
      this.outbox.push({ destination, body });
    }
  }

  private flushOutbox(): void {
    if (this.outbox.length === 0) return;
    const pending = this.outbox.splice(0, this.outbox.length);
    console.log(`[Social] reenviando ${pending.length} mensaje(s) encolado(s)`);
    for (const item of pending) {
      this.publish(item.destination, item.body);
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatInterval = setInterval(() => {
      if (this.client?.active) {
        this.client.publish({
          destination: '/app/presence/heartbeat',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ state: this.currentState() }),
        });
      }
    }, HEARTBEAT_INTERVAL_MS);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatInterval !== null) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  /** Estado de presencia para el dashboard: dentro de una partida, navegando o ausente. */
  private currentState(): PresenceState {
    if (this.router.url.startsWith('/game')) {
      return 'in_game';
    }
    const hidden = typeof document !== 'undefined' && document.visibilityState !== 'visible';
    if (hidden || Date.now() - this.lastActivity >= IDLE_THRESHOLD_MS) {
      return 'away';
    }
    return 'active';
  }

  private bindActivityTracking(): void {
    if (this.activityBound || typeof window === 'undefined') return;
    this.activityBound = true;
    const markActivity = () => (this.lastActivity = Date.now());
    ['mousemove', 'keydown', 'scroll', 'touchstart', 'click'].forEach((e) =>
      window.addEventListener(e, markActivity, { passive: true })
    );
    document.addEventListener('visibilitychange', markActivity);
  }

  private handleMessage(msg: IMessage): void {
    const notification = JSON.parse(msg.body) as { eventType: string };

    if (notification.eventType === 'FRIEND_REQUEST_RECEIVED') {
      this.friendService.appendRequest(notification as FriendRequestNotification);
      return;
    }

    if (notification.eventType === 'FRIEND_REQUEST_ACCEPTED') {
      this.friendService.loadFriends();
      return;
    }

    if (notification.eventType === 'PRESENCE_CHANGED') {
      const n = notification as PresenceChangedNotification;
      const status: OnlineStatus =
        n.presenceStatus === 'ONLINE'  ? 'online'  :
        n.presenceStatus === 'PLAYING' ? 'in-game' :
        'offline';
      this.friendService.updateFriendPresence(n.username, status);
      return;
    }

    if (notification.eventType === 'DIRECT_MESSAGE') {
      this.chatService.appendIncoming(notification as DirectMessageNotification);
    }
  }
}
