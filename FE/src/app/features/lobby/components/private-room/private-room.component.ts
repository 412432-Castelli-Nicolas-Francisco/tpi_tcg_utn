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
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { DeckListItem } from '../../../../shared/models/card.models';
import { DeckService } from '../../../../shared/services/deck.service';
import { MatchmakingService } from '../../services/matchmaking.service';
import { OpponentJoinedData } from '../../models/matchmaking.models';

type RoomMode = 'create' | 'join';

@Component({
  selector: 'app-private-room',
  standalone: true,
  imports: [TranslatePipe],
  templateUrl: './private-room.component.html',
  styleUrl: './private-room.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivateRoomComponent implements OnInit {
  readonly back = output<void>();

  private readonly deckService = inject(DeckService);
  private readonly matchmakingService = inject(MatchmakingService);
  private readonly router = inject(Router);
  readonly destroyRef = inject(DestroyRef);

  readonly roomMode = signal<RoomMode>('create');
  readonly selectedDeckId = signal<number | null>(null);
  readonly decks = signal<DeckListItem[]>([]);
  readonly roomCode = signal<string | null>(null);
  readonly isWaiting = signal(false);
  readonly isJoining = signal(false);
  readonly inputCode = signal('');
  readonly error = signal<string | null>(null);
  readonly copied = signal(false);

  constructor() {
    effect(() => {
      const event = this.matchmakingService.events();
      if (event === null) return;

      if (event.eventType === 'opponent_joined') {
        const data = event.data as OpponentJoinedData;
        this.router.navigate(['/game', data.gameId]);
      }
    });
  }

  ngOnInit(): void {
    const pending = this.matchmakingService.pendingChallengeRoom();
    if (pending) {
      this.roomCode.set(pending);
      this.isWaiting.set(true);
      this.matchmakingService.clearPendingChallengeRoom();
      return;
    }

    this.deckService.getMyDecks().subscribe({
      next: (list) => {
        const valid = list.filter((d) => d.cardCount === 60);
        this.decks.set(valid);
        if (valid.length > 0) this.selectedDeckId.set(valid[0].id);
      },
      error: () => this.error.set('Could not load decks.'),
    });
  }

  onCreateRoom(): void {
    const deckId = this.selectedDeckId();
    if (deckId === null) return;
    this.error.set(null);
    this.matchmakingService.createRoom(deckId).subscribe({
      next: (res) => {
        this.roomCode.set(res.code);
        this.isWaiting.set(true);
      },
      error: (err) => this.error.set(err?.error?.message ?? 'Could not create room.'),
    });
  }

  onJoinRoom(): void {
    const deckId = this.selectedDeckId();
    const code = this.inputCode().trim();
    if (deckId === null || code.length === 0) return;
    this.isJoining.set(true);
    this.error.set(null);
    this.matchmakingService.joinRoom(code, deckId).subscribe({
      next: (res) => this.router.navigate(['/game', res.gameId]),
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Invalid room code or room is full.');
        this.isJoining.set(false);
      },
    });
  }

  onCopyCode(): void {
    const code = this.roomCode();
    if (!code) return;
    navigator.clipboard.writeText(code).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2000);
    });
  }

  setInputCode(value: string): void {
    this.inputCode.set(value.toUpperCase().slice(0, 6));
  }

  onBack(): void {
    this.back.emit();
  }
}
