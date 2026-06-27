import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { take } from 'rxjs/operators';
import { AudioService } from '../../../shared/services/audio.service';
import { DeckService } from '../../../shared/services/deck.service';
import { PvEModeComponent } from '../components/pve-mode/pve-mode.component';
import { RankedModeComponent } from '../components/ranked-mode/ranked-mode.component';
import { RankedDetailsComponent } from '../components/ranked-details/ranked-details.component';
import { PrivateRoomComponent } from '../components/private-room/private-room.component';
import { ModeCard, MatchmakingMode } from '../models/matchmaking.models';
import { GameService } from '../../game/game-board/game.service';

@Component({
  selector: 'app-lobby-play',
  imports: [PvEModeComponent, RankedModeComponent, RankedDetailsComponent, PrivateRoomComponent, TranslatePipe],
  templateUrl: './lobby-play.component.html',
  styleUrl: './lobby-play.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LobbyPlayComponent implements OnInit, OnDestroy {
  private static readonly MODE_TRANSITION_FALLBACK_MS = 1025;

  private readonly audioService = inject(AudioService);
  private readonly gameService = inject(GameService);
  private readonly deckService = inject(DeckService);
  private transitionTimer: ReturnType<typeof setTimeout> | null = null;

  readonly selectedMode = signal<MatchmakingMode>(null);
  readonly transitioningMode = signal<MatchmakingMode>(null);
  readonly showRankedGuide = signal(false);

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

  readonly modes: ModeCard[] = [
    {
      id: 'pve',
      title: 'LOBBY.MODE.PVE.TITLE',
      imageUrl: '/lobby-modes/pve-play-vs-bot.jpg',
      mobileImageUrl: '/lobby-modes/pve-mobile.jpg',
    },
    {
      id: 'private',
      title: 'LOBBY.MODE.PRIVATE.TITLE',
      imageUrl: '/lobby-modes/private-room-versus.jpg',
      mobileImageUrl: '/lobby-modes/pvp-mobile.jpg',
    },
    {
      id: 'ranked',
      title: 'LOBBY.MODE.RANKED.TITLE',
      imageUrl: '/lobby-modes/ranked-play.jpg',
      mobileImageUrl: '/lobby-modes/ranked-mobile.jpg',
    },
  ];

  ngOnInit(): void {
    this.gameService.loadActiveGame();
  }

  ngOnDestroy(): void {
    this.clearTransitionTimer();
  }

  selectMode(id: MatchmakingMode): void {
    if (!id || this.transitioningMode()) return;
    this.audioService.playSfxWithDuck('/audio/mode-select.m4a');
    if (id === 'ranked') {
      this.deckService.getMyDecks().pipe(take(1)).subscribe();
    }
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

}
