import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  effect,
  inject,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { timer } from 'rxjs';
import { take } from 'rxjs/operators';
import { DeckListItem } from '../../../../shared/models/card.models';
import { DeckService } from '../../../../shared/services/deck.service';
import { MatchmakingService } from '../../services/matchmaking.service';
import { MatchFoundData, QueueUpdateData } from '../../models/matchmaking.models';

@Component({
  selector: 'app-ranked-mode',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './ranked-mode.component.html',
  styleUrl: './ranked-mode.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankedModeComponent implements OnInit {
  readonly back = output<void>();

  private readonly deckService = inject(DeckService);
  private readonly matchmakingService = inject(MatchmakingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly selectedDeckId = signal<number | null>(null);
  readonly decks = signal<DeckListItem[]>([]);
  readonly isSearching = signal(false);
  readonly matchFound = signal(false);
  readonly countdown = signal(3);
  readonly queuePosition = signal(0);
  readonly estimatedWait = signal(0);
  readonly opponentName = signal<string | null>(null);
  readonly opponentRank = signal<string | null>(null);
  readonly error = signal<string | null>(null);

  readonly currentRank = signal('Bronze III');
  readonly wins = signal(12);
  readonly losses = signal(8);
  readonly points = signal(1250);

  constructor() {
    effect(() => {
      const event = this.matchmakingService.events();
      if (event === null) return;

      if (event.eventType === 'QUEUE_POSITION_UPDATE') {
        const data = event.payload as QueueUpdateData;
        this.queuePosition.set(data.position);
        this.estimatedWait.set(data.estimatedWaitTime);
      } else if (event.eventType === 'MATCH_FOUND') {
        const data = event.payload as MatchFoundData;
        this.matchFound.set(true);
        this.opponentName.set(data.opponent.username);
        this.opponentRank.set(data.opponent.rating > 0 ? `${data.opponent.rating} ELO` : null);
        this.storeMatchIntro(data.gameId, data.opponent.username);
        this.startCountdown(data.gameId);
      } else if (event.eventType === 'QUEUE_TIMEOUT') {
        this.isSearching.set(false);
        this.error.set('No opponent was found before the queue timed out.');
      }
    });
  }

  ngOnInit(): void {
    this.deckService.getMyDecks().subscribe({
      next: (list) => {
        const valid = list.filter((d) => d.cardCount === 60);
        this.decks.set(valid);
        if (valid.length > 0) this.selectedDeckId.set(valid[0].id);
      },
      error: () => this.error.set('Could not load decks.'),
    });
  }

  onFindMatch(): void {
    const deckId = this.selectedDeckId();
    if (deckId === null) return;
    this.error.set(null);
    this.matchmakingService.findMatch(deckId).subscribe({
      next: (status) => {
        if (status.matched && status.gameId !== null) {
          this.startCountdown(status.gameId);
          return;
        }
        this.isSearching.set(status.queued);
        this.queuePosition.set(status.position);
        this.estimatedWait.set(status.secondsWaiting);
      },
      error: (err) => this.error.set(err?.error?.message ?? 'Could not enter queue.'),
    });
  }

  onCancelSearch(): void {
    this.matchmakingService.cancelSearch().subscribe({
      next: () => this.isSearching.set(false),
    });
  }

  onBack(): void {
    if (this.isSearching()) {
      this.onCancelSearch();
    }
    this.back.emit();
  }

  private startCountdown(gameId: number): void {
    timer(0, 1000)
      .pipe(take(4), takeUntilDestroyed(this.destroyRef))
      .subscribe((tick) => {
        this.countdown.set(3 - tick);
        if (tick === 3) {
          this.router.navigate(['/game', gameId]);
        }
      });
  }

  private storeMatchIntro(gameId: number, opponentName: string): void {
    const deckName = this.decks().find((deck) => deck.id === this.selectedDeckId())?.name
      ?? 'Selected deck';
    sessionStorage.setItem(`codemon_game_intro_${gameId}`, JSON.stringify({
      matchType: 'QUEUE',
      botDifficulty: null,
      deckName,
      opponentName,
    }));
  }
}
