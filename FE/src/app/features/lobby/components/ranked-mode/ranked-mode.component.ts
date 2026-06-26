import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  OnInit,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { Subscription, of, timer } from 'rxjs';
import { catchError, switchMap, take, tap } from 'rxjs/operators';
import { DeckListItem } from '../../../../shared/models/card.models';
import { getDeckImage } from '../../../../shared/utils/deck-image.util';
import { UserStats } from '../../../../shared/models/leaderboard.models';
import { DeckService } from '../../../../shared/services/deck.service';
import { LeaderboardService } from '../../../../shared/services/leaderboard.service';
import { AuthService } from '../../../auth/shared/auth.service';
import { User } from '../../../auth/shared/auth.models';
import { ProfileService } from '../../../profile/services/profile.service';
import { MatchmakingService } from '../../services/matchmaking.service';
import { MatchFoundData, QueueUpdateData } from '../../models/matchmaking.models';
import { DeckSelectorComponent } from '../deck-selector/deck-selector.component';
import { FlameCanvasComponent } from './flame-canvas/flame-canvas.component';
import { AudioService } from '../../../../shared/services/audio.service';

@Component({
  selector: 'app-ranked-mode',
  imports: [NgOptimizedImage, TranslatePipe, DeckSelectorComponent, FlameCanvasComponent],
  templateUrl: './ranked-mode.component.html',
  styleUrl: './ranked-mode.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RankedModeComponent implements OnInit, OnDestroy {
  readonly back = output<void>();
  readonly showGuide = output<void>();

  private readonly deckService = inject(DeckService);
  private readonly leaderboardService = inject(LeaderboardService);
  private readonly authService = inject(AuthService);
  private readonly profileService = inject(ProfileService);
  private readonly matchmakingService = inject(MatchmakingService);
  private readonly router = inject(Router);
  private readonly audioService = inject(AudioService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly overlay = inject(Overlay);
  private readonly vcr = inject(ViewContainerRef);
  private overlayRef: OverlayRef | null = null;
  readonly modalTpl = viewChild<TemplateRef<unknown>>('modalTpl');
  private countdownGameId: number | null = null;
  private queueStatusPollSub: Subscription | null = null;

  readonly selectedDeckId = signal<number | null>(null);
  readonly decks = signal<DeckListItem[]>([]);
  readonly isSearching = signal(false);
  readonly isFindingMatch = signal(false);
  readonly matchFound = signal(false);
  readonly battleStarting = signal(false);
  readonly countdown = signal(5);
  readonly queuePosition = signal(0);
  readonly estimatedWait = signal(0);
  readonly opponentName = signal<string | null>(null);
  readonly opponentRank = signal<string | null>(null);
  readonly error = signal<string | null>(null);
  readonly statsError = signal<string | null>(null);
  readonly isStatsLoading = signal(true);

  readonly currentRank = signal('—');
  readonly currentRankImage = signal<string | null>(null);
  readonly currentUsername = signal<string>('You');
  readonly currentAvatarUrl = signal<string | null>(null);
  readonly wins = signal<number | null>(null);
  readonly losses = signal<number | null>(null);
  readonly points = signal<number | null>(null);
  readonly opponentRatingValue = signal<number | null>(null);
  readonly opponentRankImage = signal<string | null>(null);
  readonly opponentRankName = signal<string | null>(null);
  readonly deckSelector = viewChild(DeckSelectorComponent);

  readonly currentDeckName = computed(() =>
    this.decks().find(d => d.id === this.selectedDeckId())?.name ?? '—'
  );

  readonly currentDeckPreview = computed(() => {
    const deck = this.decks().find(d => d.id === this.selectedDeckId());
    return deck ? getDeckImage(deck) : null;
  });

  readonly countdownDisplay = computed(() => {
    const n = this.countdown();
    const min = Math.floor(n / 60).toString().padStart(2, '0');
    const sec = (n % 60).toString().padStart(2, '0');
    return `${min}:${sec}`;
  });

  constructor() {
    this.matchmakingService.clearEvents();

    effect(() => {
      const open = this.isSearching() || this.matchFound();
      const tpl = this.modalTpl();
      if (open && tpl && !this.overlayRef) {
        this.overlayRef = this.overlay.create({
          positionStrategy: this.overlay.position().global(),
          hasBackdrop: false,
          scrollStrategy: this.overlay.scrollStrategies.block(),
          panelClass: 'bi-overlay-pane',
        });
        this.overlayRef.attach(new TemplatePortal(tpl, this.vcr));
      } else if (!open && this.overlayRef) {
        this.overlayRef.detach();
        this.overlayRef.dispose();
        this.overlayRef = null;
      }
    });

    effect(() => {
      const event = this.matchmakingService.events();
      if (event === null) return;

      if (event.eventType === 'QUEUE_POSITION_UPDATE') {
        if (this.matchFound()) return;
        const data = event.payload as QueueUpdateData;
        this.matchFound.set(false);
        this.isSearching.set(true);
        this.isFindingMatch.set(false);
        this.error.set(null);
        this.queuePosition.set(data.position);
        this.estimatedWait.set(data.estimatedWaitTime);
        this.startQueueStatusPolling();
      } else if (event.eventType === 'MATCH_FOUND') {
        const data = event.payload as MatchFoundData;
        this.applyMatchFound(
          data.gameId,
          data.opponent.username,
          data.opponent.rating,
          data.opponent.league,
        );
      } else if (event.eventType === 'QUEUE_TIMEOUT') {
        this.stopQueueStatusPolling();
        this.isSearching.set(false);
        this.error.set('No opponent was found before the queue timed out.');
      }
    });
  }

  ngOnDestroy(): void {
    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
    }
    this.stopQueueStatusPolling();
  }

  ngOnInit(): void {
    this.loadPlayerStats();
    this.loadAvatar();
    this.recoverQueueStatus();
    this.deckService.getMyDecks().subscribe({
      next: (list) => {
        this.decks.set(list);
        this.selectedDeckId.set(this.getInitialDeckId(list));
      },
      error: () => this.error.set('Could not load decks.'),
    });
  }

  private recoverQueueStatus(): void {
    this.matchmakingService.getQueueStatus()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null)),
      )
      .subscribe((status) => {
        if (!status) return;

        if (status.matched && status.gameId !== null) {
          this.applyMatchFound(
            status.gameId,
            status.opponentUsername ?? this.opponentName() ?? 'Opponent',
            status.opponentRating ?? this.opponentRatingValue(),
            status.opponentLeague ?? this.opponentRankName(),
          );
          return;
        }

        if (status.queued) {
          this.applyQueuedStatus(status.position, status.secondsWaiting);
        }
      });
  }

  private loadAvatar(): void {
    this.profileService.getMyProfile()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null)),
      )
      .subscribe((profile) => {
        if (profile?.avatarUrl) this.currentAvatarUrl.set(profile.avatarUrl);
      });
  }

  private loadPlayerStats(): void {
    const cachedUser = this.authService.getCurrentUser();
    const user$ = cachedUser
      ? of(cachedUser)
      : this.authService.getMe().pipe(tap((user) => this.authService.setCurrentUser(user)));

    user$
      .pipe(
        tap((user) => this.applyUserStats(user)),
        switchMap((user) => this.leaderboardService.getUserStats(user.id)),
        takeUntilDestroyed(this.destroyRef),
        catchError(() => {
          this.statsError.set('RANKED.STATS_ERROR');
          return of(null);
        }),
      )
      .subscribe((stats) => {
        if (stats) {
          this.applyLeaderboardStats(stats);
          this.statsError.set(null);
        }
        this.isStatsLoading.set(false);
      });
  }

  private applyLeaderboardStats(stats: UserStats): void {
    this.currentRank.set(this.formatLeague(stats.league));
    this.currentRankImage.set(this.leagueImage(stats.league));
    this.wins.set(stats.wins);
    this.losses.set(stats.losses);
    this.points.set(stats.rankingPoints);
  }

  private applyUserStats(user: User): void {
    this.currentUsername.set(user.username);
    this.currentRank.set(this.formatLeague(user.league));
    this.currentRankImage.set(this.leagueImage(user.league));
    this.wins.set(user.wins);
    this.losses.set(user.losses);
    this.points.set(user.skillRating);
  }

  private formatLeague(league?: string): string {
    if (!league) return '—';
    const normalized = league.toLowerCase();
    return normalized.charAt(0).toUpperCase() + normalized.slice(1);
  }

  private leagueImage(league?: string): string | null {
    return league ? `/ranks/${league.toLowerCase()}-rank.png` : null;
  }

  onFindMatch(): void {
    const deckId = this.selectedDeckId();
    if (deckId === null || this.isFindingMatch() || this.isSearching()) return;
    this.error.set(null);
    this.isFindingMatch.set(true);
    this.matchmakingService.findMatch(deckId).subscribe({
      next: (status) => {
        this.isFindingMatch.set(false);
        if (status.matched && status.gameId !== null) {
          this.applyMatchFound(
            status.gameId,
            status.opponentUsername ?? this.opponentName() ?? 'Opponent',
            status.opponentRating ?? this.opponentRatingValue(),
            status.opponentLeague ?? this.opponentRankName(),
          );
          return;
        }
        if (status.queued) {
          this.applyQueuedStatus(status.position, status.secondsWaiting);
        } else {
          this.isSearching.set(false);
        }
      },
      error: (err) => {
        this.isFindingMatch.set(false);
        this.stopQueueStatusPolling();
        this.error.set(err?.error?.message ?? 'Could not enter queue.');
      },
    });
  }

  onCancelSearch(): void {
    this.matchmakingService.cancelSearch().subscribe({
      next: () => {
        this.stopQueueStatusPolling();
        this.isSearching.set(false);
      },
    });
  }

  onBack(): void {
    if (this.isSearching()) {
      this.onCancelSearch();
    }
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

  private startCountdown(gameId: number): void {
    if (this.countdownGameId === gameId) return;
    this.countdownGameId = gameId;

    const total = 5;
    this.countdown.set(total);
    timer(0, 1000)
      .pipe(take(total + 1), takeUntilDestroyed(this.destroyRef))
      .subscribe((tick) => {
        this.countdown.set(total - tick);
        if (tick === total) {
          this.battleStarting.set(true);
          this.audioService.fadeOutAndStop(350);
          timer(600)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.audioService.playSfx('/audio/mode-select.m4a'));
          timer(3200)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(() => this.router.navigate(['/game', gameId]));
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

  private getInitialDeckId(decks: DeckListItem[]): number | null {
    const validDecks = decks.filter((deck) => deck.isValid ?? deck.cardCount === 60);
    return validDecks.find((deck) => deck.isFavorite)?.id ?? validDecks[0]?.id ?? null;
  }

  private applyQueuedStatus(position: number, secondsWaiting: number): void {
    this.matchFound.set(false);
    this.isSearching.set(true);
    this.isFindingMatch.set(false);
    this.error.set(null);
    this.queuePosition.set(position);
    this.estimatedWait.set(secondsWaiting);
    this.startQueueStatusPolling();
  }

  private applyMatchFound(
    gameId: number,
    opponentName: string,
    opponentRating: number | null | undefined,
    opponentLeague: string | null | undefined,
  ): void {
    this.stopQueueStatusPolling();
    this.isSearching.set(false);
    this.isFindingMatch.set(false);
    this.matchFound.set(true);
    this.opponentName.set(opponentName);
    const hasRating = typeof opponentRating === 'number' && Number.isFinite(opponentRating);
    this.opponentRank.set(hasRating ? `${opponentRating} ELO` : null);
    this.opponentRatingValue.set(hasRating ? opponentRating : null);
    this.opponentRankImage.set(opponentLeague ? this.leagueImage(opponentLeague) : null);
    this.opponentRankName.set(opponentLeague ? this.formatLeague(opponentLeague) : null);
    this.storeMatchIntro(gameId, opponentName);
    this.startCountdown(gameId);
  }

  private startQueueStatusPolling(): void {
    if (this.queueStatusPollSub !== null) return;

    this.queueStatusPollSub = timer(3000, 3000)
      .pipe(
        switchMap(() => this.matchmakingService.getQueueStatus().pipe(catchError(() => of(null)))),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((status) => {
        if (!this.isSearching() || this.matchFound()) {
          this.stopQueueStatusPolling();
          return;
        }
        if (!status) return;
        if (status.matched && status.gameId !== null) {
          this.applyMatchFound(
            status.gameId,
            status.opponentUsername ?? this.opponentName() ?? 'Opponent',
            status.opponentRating ?? this.opponentRatingValue(),
            status.opponentLeague ?? this.opponentRankName(),
          );
        } else if (status.queued) {
          this.queuePosition.set(status.position);
          this.estimatedWait.set(status.secondsWaiting);
        }
      });
  }

  private stopQueueStatusPolling(): void {
    this.queueStatusPollSub?.unsubscribe();
    this.queueStatusPollSub = null;
  }
}
