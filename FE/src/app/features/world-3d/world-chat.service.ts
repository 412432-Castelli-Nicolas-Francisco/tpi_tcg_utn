import { Injectable, signal } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { environment } from '../../../environments/environment';
import { ACCESS_TOKEN_KEY } from '../auth/shared/auth.service';
import { playerColor } from './engine/player-color';
import { ChatEntry } from './world-3d.component';

let _seq = 0;

export interface WorldChatPayload {
  type: string;
  username: string;
  content: string;
  timestamp: number;
}

/**
 * Gestiona la conexión STOMP para el chat del mundo 3D.
 * Se conecta al entrar a un lobby y se desconecta al salir.
 * Los mensajes propios ya se muestran optimistamente en el componente;
 * este servicio solo entrega los mensajes de OTROS jugadores.
 */
@Injectable({ providedIn: 'root' })
export class WorldChatService {
  private client: Client | null = null;
  private lobbyId: string | null = null;
  private localUsername: string | null = null;

  /** Mensajes recibidos de otros jugadores en este lobby. */
  readonly incoming = signal<ChatEntry | null>(null);

  connect(lobbyId: string, localUsername: string): void {
    if (this.client?.active) this.disconnect();

    this.lobbyId = lobbyId;
    this.localUsername = localUsername;
    const token = localStorage.getItem(ACCESS_TOKEN_KEY) ?? '';

    this.client = new Client({
      webSocketFactory: () => new SockJS(environment.wsUrl),
      connectHeaders: { Authorization: `Bearer ${token}` },
      onConnect: () => {
        this.client!.subscribe(
          `/topic/world/${lobbyId}`,
          (msg: IMessage) => this.handle(JSON.parse(msg.body) as WorldChatPayload),
        );
      },
      onStompError: (frame) => console.error('[WorldChat] STOMP error', frame),
      reconnectDelay: 5000,
    });

    this.client.activate();
  }

  send(content: string): void {
    if (!this.client?.active || !this.lobbyId) return;
    this.client.publish({
      destination: `/app/world/${this.lobbyId}/chat`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content }),
    });
  }

  disconnect(): void {
    this.client?.deactivate();
    this.client = null;
    this.lobbyId = null;
    this.localUsername = null;
  }

  private handle(payload: WorldChatPayload): void {
    // Los mensajes propios ya están en el log (optimista); ignorarlos acá.
    if (payload.username === this.localUsername) return;

    const entry: ChatEntry = {
      username: payload.username,
      text: payload.content,
      color: playerColor(payload.username),
      id: ++_seq,
    };
    this.incoming.set(entry);
  }
}
