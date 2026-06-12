import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { EMPTY, catchError, interval, switchMap, takeWhile } from 'rxjs';
import { TranslatePipe } from '@ngx-translate/core';
import { DeckListItem } from '../../../../shared/models/card.models';
import { DeckService } from '../../../../shared/services/deck.service';
import { MatchmakingService } from '../../services/matchmaking.service';
import { RoomResponse } from '../../models/matchmaking.models';
import { AuthService } from '../../../auth/shared/auth.service';
import { DeckSelectorComponent } from '../deck-selector/deck-selector.component';

type RoomMode = 'create' | 'join';

@Component({
  selector: 'app-private-room',
  imports: [TranslatePipe, DeckSelectorComponent],
  templateUrl: './private-room.component.html',
  styleUrl: './private-room.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrivateRoomComponent implements OnInit {
  readonly back = output<void>();

  private readonly deckService = inject(DeckService);
  private readonly matchmakingService = inject(MatchmakingService);
  private readonly router = inject(Router);
  private readonly authService = inject(AuthService);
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
  readonly room = signal<RoomResponse | null>(null);
  readonly isMarkingReady = signal(false);
  readonly playerCount = computed(() => this.room()?.members.length ?? 0);
  readonly ownReady = computed(() => {
    const userId = this.authService.getCurrentUser()?.id;
    return this.room()?.members.some((member) => member.userId === userId && member.ready) ?? false;
  });
  readonly canMarkReady = computed(
    () => this.playerCount() === 2 && !this.ownReady() && this.room()?.gameId == null
  );
  readonly deckSelector = viewChild(DeckSelectorComponent);

  constructor() {
    effect(() => {
      const event = this.matchmakingService.events();
      if (event === null) return;

      if (
        event.eventType === 'ROOM_STATE_CHANGED' ||
        event.eventType === 'ROOM_READY'
      ) {
        const room = event.payload as RoomResponse;
        if (room.code !== this.roomCode()) return;
        this.room.set(room);
        if (event.eventType === 'ROOM_READY' && room.gameId !== null) {
          this.storeMatchIntro(room.gameId, room);
          this.router.navigate(['/game', room.gameId]);
        }
      } else if (
        event.eventType === 'ROOM_CANCELLED' ||
        event.eventType === 'ROOM_EXPIRED'
      ) {
        const room = event.payload as RoomResponse;
        if (room.code === this.roomCode()) {
          this.error.set(
            event.eventType === 'ROOM_EXPIRED' ? 'The room expired.' : 'The room was cancelled.'
          );
        }
      }
    });
  }

  ngOnInit(): void {
    this.deckService.getMyDecks().subscribe({
      next: (list) => {
        this.decks.set(list);
        this.selectedDeckId.set(this.getInitialDeckId(list));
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
        this.room.set(res);
        this.isWaiting.set(true);
        this.startRoomPolling(res.code);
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
      next: (res) => {
        this.roomCode.set(res.code);
        this.room.set(res);
        this.isWaiting.set(true);
        this.isJoining.set(false);
        this.startRoomPolling(res.code);
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Invalid room code or room is full.');
        this.isJoining.set(false);
      },
    });
  }

  onReady(): void {
    const code = this.roomCode();
    if (!code || !this.canMarkReady()) return;
    this.isMarkingReady.set(true);
    this.error.set(null);
    this.matchmakingService.markRoomReady(code).subscribe({
      next: (room) => {
        this.room.set(room);
        this.isMarkingReady.set(false);
        if (room.gameId !== null) {
          this.storeMatchIntro(room.gameId, room);
          this.router.navigate(['/game', room.gameId]);
        }
      },
      error: (err) => {
        this.error.set(err?.error?.message ?? 'Could not mark the room as ready.');
        this.isMarkingReady.set(false);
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

  onDeckSelected(deckId: number): void {
    this.selectedDeckId.set(deckId);
  }

  onFavoriteChanged(deckId: number): void {
    this.deckService.toggleFavorite(deckId).subscribe({
      next: (isFavorite) => {
        this.decks.update((decks) =>
          decks.map((deck) => ({
            ...deck,
            isFavorite: isFavorite ? deck.id === deckId : deck.id === deckId ? false : deck.isFavorite,
          }))
        );
        this.deckSelector()?.favoriteUpdateComplete();
      },
      error: () => {
        this.error.set('Could not update favorite deck.');
        this.deckSelector()?.favoriteUpdateComplete();
      },
    });
  }

  private startRoomPolling(code: string): void {
    interval(3000).pipe(
      takeUntilDestroyed(this.destroyRef),
      switchMap(() => this.matchmakingService.getRoom(code).pipe(catchError(() => EMPTY))),
      takeWhile((room) => room.gameId == null, true),
    ).subscribe((room) => {
      this.room.set(room);
      if (room.gameId != null) {
        this.storeMatchIntro(room.gameId, room);
        this.router.navigate(['/game', room.gameId]);
      }
    });
  }

  private storeMatchIntro(gameId: number, room: RoomResponse): void {
    const currentUserId = this.authService.getCurrentUser()?.id;
    const opponent = room.members.find((member) => member.userId !== currentUserId);
    const deckName = this.decks().find((deck) => deck.id === this.selectedDeckId())?.name
      ?? 'Selected deck';
    sessionStorage.setItem(`codemon_game_intro_${gameId}`, JSON.stringify({
      matchType: 'ROOM',
      botDifficulty: null,
      deckName,
      opponentName: opponent ? `Player ${opponent.userId}` : 'Opponent',
    }));
  }

  private getInitialDeckId(decks: DeckListItem[]): number | null {
    const validDecks = decks.filter((deck) => deck.isValid ?? deck.cardCount === 60);
    return validDecks.find((deck) => deck.isFavorite)?.id ?? validDecks[0]?.id ?? null;
  }
}
