import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  output,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DeckListItem } from '../../../../shared/models/card.models';
import { DeckService } from '../../../../shared/services/deck.service';
import { MatchmakingService } from '../../services/matchmaking.service';
import { DifficultyLevel } from '../../models/matchmaking.models';

@Component({
  selector: 'app-pve-mode',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './pve-mode.component.html',
  styleUrl: './pve-mode.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PvEModeComponent implements OnInit {
  readonly back = output<void>();

  private readonly deckService = inject(DeckService);
  private readonly matchmakingService = inject(MatchmakingService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly difficulty = signal<DifficultyLevel>('EASY');
  readonly selectedDeckId = signal<number | null>(null);
  readonly decks = signal<DeckListItem[]>([]);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly canPlay = computed(() => this.selectedDeckId() !== null && !this.loading());

  readonly difficulties: DifficultyLevel[] = ['EASY', 'MEDIUM', 'HARD'];

  ngOnInit(): void {
    this.deckService.getMyDecks().subscribe({
      next: (list) => {
        const valid = list.filter((d) => d.cardCount === 60);
        this.decks.set(valid);
        if (valid.length > 0) {
          this.selectedDeckId.set(valid[0].id);
        }
      },
      error: () => this.error.set('Could not load decks.'),
    });
  }

  onPlay(): void {
    const deckId = this.selectedDeckId();
    if (deckId === null) return;
    const selectedDeck = this.decks().find((deck) => deck.id === deckId);
    this.loading.set(true);
    this.error.set(null);
    this.matchmakingService.startPve(deckId, this.difficulty()).subscribe({
      next: (res) => {
        sessionStorage.setItem(`codemon_game_intro_${res.gameId}`, JSON.stringify({
          matchType: 'PVE',
          botDifficulty: this.difficulty(),
          deckName: selectedDeck?.name ?? 'Mazo seleccionado',
        }));
        this.router.navigate(['/game', res.gameId]);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Could not start game.');
        this.loading.set(false);
      },
    });
  }

  onBack(): void {
    this.back.emit();
  }
}
