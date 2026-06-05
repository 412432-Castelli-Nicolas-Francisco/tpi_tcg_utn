import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { PvEModeComponent } from '../components/pve-mode/pve-mode.component';
import { RankedModeComponent } from '../components/ranked-mode/ranked-mode.component';
import { PrivateRoomComponent } from '../components/private-room/private-room.component';
import { MatchmakingMode, ModeCard } from '../models/matchmaking.models';

@Component({
  selector: 'app-lobby-play',
  imports: [PvEModeComponent, RankedModeComponent, PrivateRoomComponent],
  templateUrl: './lobby-play.component.html',
  styleUrl: './lobby-play.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LobbyPlayComponent {
  readonly selectedMode = signal<MatchmakingMode>(null);

  readonly modes: ModeCard[] = [
    {
      id: 'pve',
      title: 'Play vs AI',
      description: 'Practice against computer opponents',
      icon: 'AI',
    },
    {
      id: 'ranked',
      title: 'Ranked PVP',
      description: 'Compete in ranked matchmaking',
      icon: 'RP',
    },
    {
      id: 'private',
      title: 'Private Room',
      description: 'Play with friends using room codes',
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
