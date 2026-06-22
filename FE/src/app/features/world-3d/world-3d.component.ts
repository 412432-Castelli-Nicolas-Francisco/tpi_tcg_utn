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
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { AuthService } from '../auth/shared/auth.service';
import { WorldEngine } from './engine/world-engine';
import { LOBBIES, LobbyDef, LobbyId } from './engine/lobbies';
import { playerColor } from './engine/player-color';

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
  private readonly canvasRef = viewChild.required<ElementRef<HTMLCanvasElement>>('gl');
  private readonly chatInputRef = viewChild<ElementRef<HTMLInputElement>>('chatInput');

  readonly loading = signal(true);
  readonly lobbies = LOBBIES;
  readonly phase = signal<'select' | 'playing'>('select');

  // ── Chat ──────────────────────────────────────────────────────────────
  readonly chatOpen = signal(false);
  readonly chatLog = signal<ChatEntry[]>([]);

  readonly localUsername = computed(() => this.auth.getCurrentUser()?.username ?? 'Trainer');
  readonly localColor = computed(() => playerColor(this.localUsername()));

  private engine?: WorldEngine;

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
  }

  selectLobby(lobby: LobbyDef): void {
    if (this.engine) return;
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
  }

  openChat(): void {
    this.engine?.setChatActive(true);
    this.chatOpen.set(true);
    // foco en el próximo tick (el elemento se renderiza con @if)
    setTimeout(() => this.chatInputRef()?.nativeElement.focus(), 0);
  }

  submitChat(text: string): void {
    const trimmed = text.trim();
    if (trimmed) {
      this.engine?.sendChat(trimmed);
      const entry: ChatEntry = {
        username: this.localUsername(),
        text: trimmed,
        color: this.localColor(),
        id: ++_chatIdSeq,
      };
      // Mantener solo los últimos 50 mensajes
      this.chatLog.update(log => [...log.slice(-49), entry]);
    }
    this.closeChat();
  }

  closeChat(): void {
    this.engine?.setChatActive(false);
    this.chatOpen.set(false);
  }

  ngOnDestroy(): void {
    document.removeEventListener('keydown', this.onDocKeyDown);
    this.engine?.dispose();
    this.engine = undefined;
  }

  exitWorld(): void {
    this.router.navigate(['/launcher/home']);
  }
}
