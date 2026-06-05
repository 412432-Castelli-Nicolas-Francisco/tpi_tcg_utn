<<<<<<< HEAD
import {
  ChangeDetectionStrategy,
  Component,
  signal,
} from '@angular/core';
=======
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

>>>>>>> 3863c85 (feat(i18n): translate game components (pokedex, leaderboard, decks, collection, friends, lobby, home))
import { PvEModeComponent } from '../components/pve-mode/pve-mode.component';
import { RankedModeComponent } from '../components/ranked-mode/ranked-mode.component';
import { PrivateRoomComponent } from '../components/private-room/private-room.component';
import { ModeCard, MatchmakingMode } from '../models/matchmaking.models';

@Component({
  selector: 'app-lobby-play',
<<<<<<< HEAD
  standalone: true,
  imports: [PvEModeComponent, RankedModeComponent, PrivateRoomComponent],
=======
  imports: [PvEModeComponent, RankedModeComponent, PrivateRoomComponent, TranslatePipe],
>>>>>>> 3863c85 (feat(i18n): translate game components (pokedex, leaderboard, decks, collection, friends, lobby, home))
  templateUrl: './lobby-play.component.html',
  styleUrl: './lobby-play.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LobbyPlayComponent {
  readonly selectedMode = signal<MatchmakingMode>(null);

  readonly modes: ModeCard[] = [
    {
      id: 'pve',
<<<<<<< HEAD
      title: 'Play vs AI',
      description: 'Practice against computer opponents',
      icon: '🤖',
    },
    {
      id: 'ranked',
      title: 'Ranked PVP',
      description: 'Compete in ranked matchmaking',
      icon: '🏆',
    },
    {
      id: 'private',
      title: 'Private Room',
      description: 'Play with friends using room codes',
      icon: '🔒',
=======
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
>>>>>>> 3863c85 (feat(i18n): translate game components (pokedex, leaderboard, decks, collection, friends, lobby, home))
    },
  ];

  selectMode(id: MatchmakingMode): void {
    this.selectedMode.set(id);
  }

  goBack(): void {
    this.selectedMode.set(null);
  }
}
