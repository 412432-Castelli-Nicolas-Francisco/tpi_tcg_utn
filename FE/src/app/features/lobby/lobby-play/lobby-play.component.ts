import { ChangeDetectionStrategy, Component, effect, inject, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { PvEModeComponent } from '../components/pve-mode/pve-mode.component';
import { RankedModeComponent } from '../components/ranked-mode/ranked-mode.component';
import { PrivateRoomComponent } from '../components/private-room/private-room.component';
import { ModeCard, MatchmakingMode } from '../models/matchmaking.models';
import { MatchmakingService } from '../services/matchmaking.service';

@Component({
  selector: 'app-lobby-play',
  imports: [PvEModeComponent, RankedModeComponent, PrivateRoomComponent, TranslatePipe],
  templateUrl: './lobby-play.component.html',
  styleUrl: './lobby-play.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LobbyPlayComponent {
  private readonly matchmakingService = inject(MatchmakingService);

  readonly selectedMode = signal<MatchmakingMode>(null);

  constructor() {
    effect(() => {
      if (this.matchmakingService.pendingChallengeRoom() !== null) {
        this.selectedMode.set('private');
      }
    });
  }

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

  selectMode(id: MatchmakingMode): void {
    this.selectedMode.set(id);
  }

  goBack(): void {
    this.selectedMode.set(null);
  }
}
