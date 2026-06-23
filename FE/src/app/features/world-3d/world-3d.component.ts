import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnDestroy,
  inject,
  signal,
  viewChild,
  computed,
  effect,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthService } from '../auth/shared/auth.service';
import { WorldEngine } from './engine/world-engine';
import { LOBBIES, LobbyDef, LobbyId } from './engine/lobbies';
import { playerColor } from './engine/player-color';
import { WorldChatService } from './world-chat.service';
import { LobbyStatus, WorldLobbyStatusService } from './world-lobby-status.service';

export interface ChatEntry {
  username: string;
  text: string;
  color: string;
  id: number;
}

let _chatIdSeq = 0;

@Component({
  selector: 'app-world-3d',
  imports: [TranslatePipe],
  templateUrl: './world-3d.component.html',
  styleUrl: './world-3d.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class World3dComponent implements AfterViewInit, OnDestroy {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly worldChat = inject(WorldChatService);
  private readonly lobbyStatus = inject(WorldLobbyStatusService);
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('gl');
  private readonly chatInputRef = viewChild<ElementRef<HTMLInputElement>>('chatInput');
  private readonly chatLogRef = viewChild<ElementRef<HTMLElement>>('chatLogEl');

  readonly loading = signal(true);
  readonly lobbies = LOBBIES;
  readonly phase = signal<'select' | 'playing'>('select');
  readonly lobbyFullError = signal<string | null>(null);
  readonly lobbyStatuses = signal<Record<string, LobbyStatus>>({});

  private statusRefreshInterval?: ReturnType<typeof setInterval>;

  // ── Chat ──────────────────────────────────────────────────────────────
  readonly chatOpen = signal(false);
  readonly chatLog = signal<ChatEntry[]>([]);

  readonly localUsername = computed(() => this.auth.getCurrentUser()?.username ?? 'Trainer');
  readonly localColor = computed(() => playerColor(this.localUsername()));

  private engine?: WorldEngine;
  private positionInterval?: ReturnType<typeof setInterval>;

  constructor() {
    // Mensaje de chat de otro jugador → log + burbuja sobre su avatar
    effect(() => {
      const entry = this.worldChat.incoming();
      if (entry) {
        this.chatLog.update(log => [...log.slice(-49), entry]);
        this.engine?.showRemoteChatBubble(entry.username, entry.text);
        this.scrollChatLog();
      }
    });

    // Posición de otro jugador → actualizar su avatar en Three.js
    effect(() => {
      const pos = this.worldChat.incomingPosition();
      if (pos) {
        this.engine?.updateRemotePlayer(pos.username, pos.x, pos.y, pos.z, pos.heading, pos.trainerModel);
      }
    });
  }

  private readonly onDocKeyDown = (e: KeyboardEvent) => {
    if (this.phase() !== 'playing') return;
    if (e.key === 'Enter' && !this.chatOpen()) {
      e.preventDefault();
      this.openChat();
    }
    if (e.key === 'Escape' && this.chatOpen()) {
      this.closeChat();
    }
  };

  ngAfterViewInit(): void {
    document.addEventListener('keydown', this.onDocKeyDown);
    this.refreshLobbyStatuses();
    this.statusRefreshInterval = setInterval(() => {
      if (this.phase() === 'select') this.refreshLobbyStatuses();
    }, 10_000);
  }

  private async refreshLobbyStatuses(): Promise<void> {
    const results = await Promise.allSettled(
      LOBBIES.map(l => this.lobbyStatus.getStatus(l.id)),
    );
    const map: Record<string, LobbyStatus> = {};
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') map[LOBBIES[i].id] = r.value;
    });
    this.lobbyStatuses.set(map);
  }

  async selectLobby(lobby: LobbyDef): Promise<void> {
    if (this.engine) return;
    this.lobbyFullError.set(null);

    if (lobby.maxPlayers !== undefined) {
      try {
        const status = await this.lobbyStatus.getStatus(lobby.id);
        if (status.full) {
          this.lobbyFullError.set(lobby.name);
          return;
        }
      } catch {
        // Si falla la consulta, dejamos entrar (degraded gracefully)
      }
    }

    const name = this.localUsername();
    this.phase.set('playing');
    this.loading.set(true);
    this.engine = new WorldEngine(
      this.canvasRef().nativeElement,
      name,
      lobby.id as LobbyId,
    );
    this.engine.start();
    this.loading.set(false);
    this.worldChat.connect(lobby.id, name);

    // Enviar posición al servidor cada 100 ms (~10 fps)
    this.positionInterval = setInterval(() => {
      if (!this.engine) return;
      const { x, y, z, heading, trainerModel } = this.engine.getLocalPlayerState();
      this.worldChat.sendPosition(x, y, z, heading, trainerModel);
    }, 100);
  }

  openChat(): void {
    this.engine?.setChatActive(true);
    this.chatOpen.set(true);
    setTimeout(() => this.chatInputRef()?.nativeElement.focus(), 0);
  }

  submitChat(text: string): void {
    const trimmed = text.trim();
    if (!trimmed) {
      this.closeChat();
      return;
    }
    this.engine?.sendChat(trimmed);
    this.chatLog.update(log => [...log.slice(-49), {
      username: this.localUsername(),
      text: trimmed,
      color: this.localColor(),
      id: ++_chatIdSeq,
    }]);
    this.worldChat.send(trimmed);
    this.closeChat();
    this.scrollChatLog();
  }

  private scrollChatLog(): void {
    setTimeout(() => {
      const el = this.chatLogRef()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    }, 0);
  }

  closeChat(): void {
    this.engine?.setChatActive(false);
    this.chatOpen.set(false);
  }

  ngOnDestroy(): void {
    document.removeEventListener('keydown', this.onDocKeyDown);
    clearInterval(this.statusRefreshInterval);
    clearInterval(this.positionInterval);
    this.worldChat.disconnect();
    this.engine?.dispose();
    this.engine = undefined;
  }

  exitWorld(): void {
    clearInterval(this.positionInterval);
    this.worldChat.disconnect();
    this.router.navigate(['/launcher/home']);
  }
}
