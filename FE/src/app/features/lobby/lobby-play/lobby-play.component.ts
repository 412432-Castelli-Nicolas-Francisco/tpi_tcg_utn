import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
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
export class LobbyPlayComponent implements OnInit {
  private readonly gameService = inject(GameService);
  private readonly router = inject(Router);

  readonly selectedMode = signal<MatchmakingMode>(null);
  readonly activeGame = signal<ActiveGameResponse | null>(null);
  readonly showFinalizeConfirm = signal(false);
  readonly isFinalizing = signal(false);
  readonly finalizeError = signal<string | null>(null);

  readonly modes: ModeCard[] = [
    {
      id: 'pve',
      title: 'LOBBY.MODE.PVE.TITLE',
      description: 'LOBBY.MODE.PVE.DESC',
      icon: 'AI',
    },
    {
      id: 'ranked',
      title: 'LOBBY.MODE.RANKED.TITLE',
      description: 'LOBBY.MODE.RANKED.DESC',
      icon: 'RP',
    },
    {
      id: 'private',
      title: 'LOBBY.MODE.PRIVATE.TITLE',
      description: 'LOBBY.MODE.PRIVATE.DESC',
      icon: 'PR',
    },
  ];

  ngOnInit(): void {
    this.gameService.getMyActiveGame().subscribe({
      next: (game) => this.activeGame.set(game),
      // Silent fail: the banner is opt-in; absence shouldn't block the lobby.
      error: () => this.activeGame.set(null),
    });
  }

  selectMode(id: MatchmakingMode): void {
    this.selectedMode.set(id);
  }

  goBack(): void {
    this.selectedMode.set(null);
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
