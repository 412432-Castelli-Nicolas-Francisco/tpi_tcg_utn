import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { AudioService } from '../../../shared/services/audio.service';
import { PvEModeComponent } from '../components/pve-mode/pve-mode.component';
import { RankedModeComponent } from '../components/ranked-mode/ranked-mode.component';
import { PrivateRoomComponent } from '../components/private-room/private-room.component';
import { ModeCard, MatchmakingMode } from '../models/matchmaking.models';
import { GameService } from '../../game/game-board/game.service';
import { ActionType, ActiveGameResponse } from '../../game/game-board/game.models';

@Component({
  selector: 'app-lobby-play',
  imports: [PvEModeComponent, RankedModeComponent, PrivateRoomComponent, TranslatePipe],
  templateUrl: './lobby-play.component.html',
  styleUrl: './lobby-play.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LobbyPlayComponent implements OnInit, OnDestroy {
  private static readonly MODE_TRANSITION_FALLBACK_MS = 1025;

  private readonly gameService = inject(GameService);
  private readonly router = inject(Router);
  private readonly audioService = inject(AudioService);
  private transitionTimer: ReturnType<typeof setTimeout> | null = null;

  readonly selectedMode = signal<MatchmakingMode>(null);
  readonly transitioningMode = signal<MatchmakingMode>(null);
  readonly activeGame = signal<ActiveGameResponse | null>(null);

  readonly headerKeys = computed(() => {
    const mode = this.selectedMode();
    if (!mode) return { eyebrow: null, title: 'LOBBY.TITLE', subtitle: 'LOBBY.SUBTITLE' };
    const k = mode.toUpperCase();
    return {
      eyebrow: `LOBBY.MODE.${k}.EYEBROW`,
      title:   `LOBBY.MODE.${k}.TITLE`,
      subtitle: `LOBBY.MODE.${k}.DESC`,
    };
  });
  readonly showFinalizeConfirm = signal(false);
  readonly isFinalizing = signal(false);
  readonly finalizeError = signal<string | null>(null);

  readonly modes: ModeCard[] = [
    {
      id: 'pve',
      title: 'LOBBY.MODE.PVE.TITLE',
      imageUrl: '/lobby-modes/pve-play-vs-bot.jpg',
    },
    {
      id: 'private',
      title: 'LOBBY.MODE.PRIVATE.TITLE',
      imageUrl: '/lobby-modes/private-room-versus.jpg',
    },
    {
      id: 'ranked',
      title: 'LOBBY.MODE.RANKED.TITLE',
      imageUrl: '/lobby-modes/ranked-play.jpg',
    },
  ];

  ngOnInit(): void {
    this.gameService.getMyActiveGame().subscribe({
      next: (game) => this.activeGame.set(game),
      // Silent fail: the banner is opt-in; absence shouldn't block the lobby.
      error: () => this.activeGame.set(null),
    });
  }

  ngOnDestroy(): void {
    this.clearTransitionTimer();
  }

  selectMode(id: MatchmakingMode): void {
    if (!id || this.transitioningMode()) return;
    this.audioService.playSfxWithDuck('/audio/mode-select.mp3');
    this.transitioningMode.set(id);
    this.transitionTimer = setTimeout(
      () => this.finishModeTransition(id),
      LobbyPlayComponent.MODE_TRANSITION_FALLBACK_MS,
    );
  }

  completeModeTransition(id: MatchmakingMode, event: AnimationEvent): void {
    if (
      !id ||
      this.transitioningMode() !== id ||
      event.target !== event.currentTarget ||
      event.animationName !== 'selected-mode-transition'
    ) {
      return;
    }

    this.finishModeTransition(id);
  }

  private finishModeTransition(id: MatchmakingMode): void {
    if (!id || this.transitioningMode() !== id) return;

    this.clearTransitionTimer();
    this.selectedMode.set(id);
    this.transitioningMode.set(null);
  }

  goBack(): void {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.clearTransitionTimer();
    this.transitioningMode.set(null);
    this.selectedMode.set(null);
  }

  private clearTransitionTimer(): void {
    if (this.transitionTimer === null) return;
    clearTimeout(this.transitionTimer);
    this.transitionTimer = null;
  }

  resumeActiveGame(): void {
    const game = this.activeGame();
    if (!game) return;
    this.router.navigate(['/game', game.gameId]);
  }

  dismissResumeBanner(): void {
    this.activeGame.set(null);
  }

  openFinalizeConfirm(): void {
    this.finalizeError.set(null);
    this.showFinalizeConfirm.set(true);
  }

  cancelFinalize(): void {
    if (this.isFinalizing()) return;
    this.showFinalizeConfirm.set(false);
  }

  confirmFinalize(): void {
    const game = this.activeGame();
    if (!game || this.isFinalizing()) return;
    this.isFinalizing.set(true);
    this.finalizeError.set(null);
    this.gameService
      .processAction(game.gameId, { type: ActionType.CONCEDE })
      .subscribe({
        next: () => {
          this.isFinalizing.set(false);
          this.showFinalizeConfirm.set(false);
          this.activeGame.set(null);
        },
        error: (err) => {
          this.isFinalizing.set(false);
          this.finalizeError.set(err?.error?.message ?? 'Could not finalize the match.');
        },
      });
  }
}
