import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  Renderer2,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { UpperCasePipe } from '@angular/common';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { NgIconComponent } from '@ng-icons/core';

import { FriendService } from '../../../../shared/services/friend.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { MatchmakingService } from '../../../lobby/services/matchmaking.service';
import { DeckListItem } from '../../../../shared/models/card.models';
import { Friend, GameInvitation } from '../../models/friends.models';

type AddFriendStatus = 'idle' | 'loading' | 'success' | 'error';

@Component({
  selector: 'app-friends-modal',
  host: { 'tabindex': '-1' },
  imports: [NgIconComponent, TranslatePipe, UpperCasePipe, ReactiveFormsModule],
  templateUrl: './friends-modal.component.html',
  styleUrl: './friends-modal.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FriendsModalComponent implements OnInit {
  private readonly friendService = inject(FriendService);
  private readonly deckService = inject(DeckService);
  private readonly matchmakingService = inject(MatchmakingService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly renderer = inject(Renderer2);
  private readonly destroyRef = inject(DestroyRef);

  readonly addFriendControl = new FormControl('', Validators.required);
  readonly addFriendStatus = signal<AddFriendStatus>('idle');
  readonly addFriendError = signal('');

  readonly isOpen = computed(() => this.friendService.isFriendsModalOpen());
  readonly friends = computed(() => this.friendService.friends());
  readonly requests = computed(() => this.friendService.requests());
  readonly invitations = computed(() => this.friendService.invitations());

  readonly onlineFriends = computed(() => this.friends().filter(f => f.status === 'online'));
  readonly playingFriends = computed(() => this.friends().filter(f => f.status === 'playing'));
  readonly inGameFriends = computed(() => this.friends().filter(f => f.status === 'in-game'));
  readonly awayFriends = computed(() => this.friends().filter(f => f.status === 'away'));
  readonly offlineFriends = computed(() => this.friends().filter(f => f.status === 'offline'));

  readonly hasAnyRequests = computed(() => this.requests().length > 0);
  readonly hasAnyInvitations = computed(() => this.invitations().length > 0);
  readonly hasAnyFriends = computed(() => this.friends().length > 0);

  // Challenge state
  readonly challengingFriend = signal<Friend | null>(null);
  readonly decks = signal<DeckListItem[]>([]);
  readonly selectedDeckId = signal<number | null>(null);
  readonly isChallengeSending = signal(false);

  // Accept invitation state
  readonly acceptingInvitation = signal<GameInvitation | null>(null);
  readonly isJoining = signal(false);

  ngOnInit(): void {
    this.friendService.loadFriends();
    this.friendService.loadPendingRequests();

    const unlisten = this.renderer.listen('document', 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Escape' && this.isOpen()) {
        this.close();
      }
    });
    this.destroyRef.onDestroy(() => unlisten());
  }

  close(): void {
    this.friendService.closeFriendsModal();
    this.addFriendControl.reset();
    this.addFriendStatus.set('idle');
    this.addFriendError.set('');
    this.cancelChallenge();
    this.cancelAccept();
  }

  acceptRequest(friendshipId: number): void {
    this.friendService.acceptRequest(friendshipId);
  }

  declineRequest(friendshipId: number): void {
    this.friendService.declineRequest(friendshipId);
  }

  // ---- Challenge flow ----

  onChallengeClick(friend: Friend): void {
    this.cancelAccept();
    this.challengingFriend.set(friend);
    if (this.decks().length === 0) {
      this.deckService.getMyDecks().subscribe({
        next: list => {
          const valid = list.filter(d => d.cardCount === 60);
          this.decks.set(valid);
          if (valid.length > 0) this.selectedDeckId.set(valid[0].id);
        },
        error: () => this.decks.set([]),
      });
    } else if (this.selectedDeckId() === null && this.decks().length > 0) {
      this.selectedDeckId.set(this.decks()[0].id);
    }
  }

  cancelChallenge(): void {
    this.challengingFriend.set(null);
    this.isChallengeSending.set(false);
  }

  confirmChallenge(): void {
    const friend = this.challengingFriend();
    const deckId = this.selectedDeckId();
    if (!friend || deckId === null || this.isChallengeSending()) return;

    this.isChallengeSending.set(true);
    this.friendService.challengeFriend(friend.id, deckId).subscribe({
      next: res => {
        this.matchmakingService.activateChallengeRoom(res.roomCode);
        this.close();
        this.router.navigate(['/lobby']);
      },
      error: () => this.isChallengeSending.set(false),
    });
  }

  selectDeck(deckId: number): void {
    this.selectedDeckId.set(deckId);
  }

  // ---- Accept invitation flow ----

  onAcceptClick(inv: GameInvitation): void {
    this.cancelChallenge();
    this.acceptingInvitation.set(inv);
    if (this.decks().length === 0) {
      this.deckService.getMyDecks().subscribe({
        next: list => {
          const valid = list.filter(d => d.cardCount === 60);
          this.decks.set(valid);
          if (valid.length > 0) this.selectedDeckId.set(valid[0].id);
        },
        error: () => this.decks.set([]),
      });
    } else if (this.selectedDeckId() === null && this.decks().length > 0) {
      this.selectedDeckId.set(this.decks()[0].id);
    }
  }

  cancelAccept(): void {
    this.acceptingInvitation.set(null);
    this.isJoining.set(false);
  }

  confirmAccept(): void {
    const inv = this.acceptingInvitation();
    const deckId = this.selectedDeckId();
    if (!inv || deckId === null || this.isJoining()) return;

    this.isJoining.set(true);
    this.matchmakingService.joinRoom(inv.roomCode, deckId).subscribe({
      next: res => {
        this.close();
        this.router.navigate(['/game', res.gameId]);
      },
      error: () => this.isJoining.set(false),
    });
  }

  declineInvitation(id: number): void {
    this.friendService.declineInvitation(id);
    if (this.acceptingInvitation()?.id === id) this.cancelAccept();
  }

  sendRequest(): void {
    const username = this.addFriendControl.value?.trim();
    if (!username || this.addFriendStatus() === 'loading') return;

    this.addFriendStatus.set('loading');
    this.addFriendError.set('');

    this.friendService.sendRequest(username).subscribe({
      next: () => {
        this.addFriendStatus.set('success');
        this.addFriendControl.reset();
        setTimeout(() => this.addFriendStatus.set('idle'), 2000);
      },
      error: (err) => {
        this.addFriendStatus.set('error');
        this.addFriendError.set(err?.error?.message ?? 'Something went wrong');
      },
    });
  }

  onBackdropClick(event: MouseEvent): void {
    if ((event.target as HTMLElement).classList.contains('modal-backdrop')) {
      this.close();
    }
  }

  get statusLabel(): Record<string, string> {
    return {
      online: this.translate.instant('FRIENDS.STATUS.ONLINE'),
      playing: this.translate.instant('FRIENDS.STATUS.PLAYING'),
      'in-game': this.translate.instant('FRIENDS.STATUS.IN_GAME'),
      away: this.translate.instant('FRIENDS.STATUS.AWAY'),
      offline: this.translate.instant('FRIENDS.STATUS.OFFLINE'),
    };
  }
}
