import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { toSignal } from '@angular/core/rxjs-interop';
import { Subject, startWith, switchMap } from 'rxjs';

import { RouterLink } from '@angular/router';
import { NgIconComponent } from '@ng-icons/core';
import { AuthService } from '../../../../features/auth/shared/auth.service';
import { LeaderboardService } from '../../../../shared/services/leaderboard.service';
import { LoadingSpinnerComponent } from '../../../../shared/components/loading-spinner/loading-spinner.component';
import { LeaderboardEntry, LeaderboardPage } from '../../../../shared/models/leaderboard.models';

const PAGE_SIZE = 50;

const MATCH_TYPE_LABEL: Record<string, string> = {
  QUEUE: 'Ranked',
  ROOM: 'Custom',
  PVE: 'vs Bot',
};

@Component({
  selector: 'app-leaderboard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LoadingSpinnerComponent, RouterLink, NgIconComponent],
  template: `
    <div class="flex flex-col min-h-screen bg-[var(--bg-primary)]">

      <!-- Tab navigation (mirrors profile tabs, inverted) -->
      <nav style="display:flex;padding:0 24px;border-bottom:1px solid rgba(255,255,255,0.06);flex-shrink:0;">
        <a routerLink="/launcher/profile"
           style="position:relative;display:flex;align-items:center;gap:6px;height:44px;padding:0 24px;font-family:var(--font-family-base);font-size:11px;font-weight:400;letter-spacing:1.5px;text-transform:uppercase;color:#64748b;text-decoration:none;transition:color 0.2s;border-bottom:2px solid transparent;margin-bottom:-1px;">
          <ng-icon name="heroUserCircle" size="13" />
          PERFIL
        </a>
        <span style="position:relative;display:flex;align-items:center;height:44px;padding:0 24px;font-family:var(--font-family-base);font-size:11px;font-weight:400;letter-spacing:1.5px;text-transform:uppercase;color:var(--gold);border-bottom:2px solid var(--gold);margin-bottom:-1px;margin-left:auto;">
          LEADERBOARD
        </span>
      </nav>

      <div class="p-4 sm:p-6">

      <!-- Header -->
      <div class="max-w-4xl mx-auto mb-6">
        <h1 class="text-2xl font-bold text-[var(--text-primary)] mb-1">Leaderboard</h1>
        <p class="text-sm text-[var(--text-secondary)]">Top trainers ranked by skill rating</p>
      </div>

      <!-- Filter tabs -->
      <div class="max-w-4xl mx-auto mb-4 flex gap-2">
        <button
          class="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          [class.bg-[var(--accent-primary)]]="activeFilter() === 'pvp'"
          [class.text-white]="activeFilter() === 'pvp'"
          [class.bg-[var(--bg-secondary)]]="activeFilter() !== 'pvp'"
          [class.text-[var(--text-secondary)]]="activeFilter() !== 'pvp'"
          (click)="setFilter('pvp')">
          PVP Ranked
        </button>
        <button
          class="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
          [class.bg-[var(--accent-primary)]]="activeFilter() === 'all'"
          [class.text-white]="activeFilter() === 'all'"
          [class.bg-[var(--bg-secondary)]]="activeFilter() !== 'all'"
          [class.text-[var(--text-secondary)]]="activeFilter() !== 'all'"
          (click)="setFilter('all')">
          All Modes
        </button>
      </div>

      <!-- Table -->
      <div class="max-w-4xl mx-auto">

        @if (loading()) {
          <div class="flex justify-center py-16">
            <app-loading-spinner />
          </div>
        } @else if (error()) {
          <div class="text-center py-16 text-[var(--text-secondary)]">
            <p class="text-lg">Could not load leaderboard.</p>
            <button
              class="mt-4 px-4 py-2 bg-[var(--accent-primary)] text-white rounded-lg text-sm"
              (click)="reload()">
              Retry
            </button>
          </div>
        } @else {
          <div class="rounded-xl overflow-hidden border border-[var(--border-color)]">
            <table class="w-full text-sm">
              <thead>
                <tr class="bg-[var(--bg-secondary)] text-[var(--text-secondary)] text-xs uppercase tracking-wide">
                  <th class="px-4 py-3 text-left w-12">#</th>
                  <th class="px-4 py-3 text-center w-16">League</th>
                  <th class="px-4 py-3 text-left">Trainer</th>
                  <th class="px-4 py-3 text-right">Rating</th>
                </tr>
              </thead>
              <tbody>
                @for (entry of entries(); track entry.userId) {
                  <tr
                    class="border-t border-[var(--border-color)] transition-colors"
                    [class.bg-[var(--bg-secondary)]]="!isCurrentUser(entry)"
                    [class.bg-[var(--bg-primary)]]="!isCurrentUser(entry)"
                    [class.bg-amber-500\/10]="isCurrentUser(entry)"
                    [class.border-l-2]="isCurrentUser(entry)"
                    [class.border-l-amber-400]="isCurrentUser(entry)">
                    <td class="px-4 py-3 font-bold text-[var(--text-secondary)]">
                      @if (entry.rank <= 3) {
                        <span class="text-base">{{ rankMedal(entry.rank) }}</span>
                      } @else {
                        {{ entry.rank }}
                      }
                    </td>
                    <td class="px-4 py-3 text-center">
                      <div class="flex items-center justify-center mx-auto" style="width:40px;height:40px;">
                        @if (entry.league) {
                          <span class="text-xs font-semibold uppercase tracking-wide px-2 py-0.5 rounded-full border"
                                [class.text-amber-400]="entry.league.toUpperCase() === 'GOLD'"
                                [class.border-amber-400]="entry.league.toUpperCase() === 'GOLD'"
                                [class.bg-amber-400\/10]="entry.league.toUpperCase() === 'GOLD'"
                                [class.text-slate-300]="entry.league.toUpperCase() === 'SILVER'"
                                [class.border-slate-400]="entry.league.toUpperCase() === 'SILVER'"
                                [class.bg-slate-400\/10]="entry.league.toUpperCase() === 'SILVER'"
                                [class.text-orange-400]="entry.league.toUpperCase() === 'BRONZE'"
                                [class.border-orange-400]="entry.league.toUpperCase() === 'BRONZE'"
                                [class.bg-orange-400\/10]="entry.league.toUpperCase() === 'BRONZE'"
                                [class.text-[var(--text-secondary)]]="!['GOLD','SILVER','BRONZE'].includes(entry.league.toUpperCase())"
                                [class.border-[var(--border-color)]]="!['GOLD','SILVER','BRONZE'].includes(entry.league.toUpperCase())">
                            {{ entry.league }}
                          </span>
                        } @else {
                          <span class="text-[var(--text-secondary)]">—</span>
                        }
                      </div>
                    </td>
                    <td class="px-4 py-3">
                      <span
                        class="font-semibold"
                        [class.text-[var(--text-primary)]]="!isCurrentUser(entry)"
                        [class.text-amber-500]="isCurrentUser(entry)">
                        {{ entry.username }}
                      </span>
                      @if (isCurrentUser(entry)) {
                        <span class="ml-2 text-xs text-amber-400 font-normal">(you)</span>
                      }
                    </td>
                    <td class="px-4 py-3 text-right font-bold text-base text-[var(--text-primary)]">
                      {{ entry.skillRating }}
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="px-4 py-12 text-center text-[var(--text-secondary)]">
                      No players found.
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>

          <!-- Pagination -->
          @if (totalPages() > 1) {
            <div class="flex items-center justify-between mt-4 px-1">
              <span class="text-xs text-[var(--text-secondary)]">
                Page {{ currentPage() + 1 }} of {{ totalPages() }}
                · {{ totalElements() }} players
              </span>
              <div class="flex gap-2">
                <button
                  class="px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-secondary)] text-[var(--text-secondary)] disabled:opacity-40 transition-opacity"
                  [disabled]="currentPage() === 0"
                  (click)="prevPage()">
                  ← Prev
                </button>
                <button
                  class="px-3 py-1.5 rounded-lg text-xs bg-[var(--bg-secondary)] text-[var(--text-secondary)] disabled:opacity-40 transition-opacity"
                  [disabled]="currentPage() >= totalPages() - 1"
                  (click)="nextPage()">
                  Next →
                </button>
              </div>
            </div>
          }
        }

      </div>

      </div>
    </div>
  `,
})
export class LeaderboardComponent implements OnInit {
  private readonly leaderboardService = inject(LeaderboardService);
  private readonly authService = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);

  readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });

  readonly activeFilter = signal<'pvp' | 'all'>('pvp');
  readonly currentPage = signal(0);
  readonly loading = signal(true);
  readonly error = signal(false);

  private readonly leaderboardData = signal<LeaderboardPage | null>(null);
  private readonly trigger$ = new Subject<void>();

  readonly entries = computed(() => this.leaderboardData()?.content ?? []);
  readonly totalPages = computed(() => this.leaderboardData()?.totalPages ?? 0);
  readonly totalElements = computed(() => this.leaderboardData()?.totalElements ?? 0);

  ngOnInit(): void {
    this.trigger$.pipe(
      startWith(null),
      switchMap(() => {
        this.loading.set(true);
        this.error.set(false);
        return this.leaderboardService.getLeaderboard(this.activeFilter(), this.currentPage(), PAGE_SIZE);
      }),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe({
      next: (data) => {
        this.leaderboardData.set(data);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  setFilter(filter: 'pvp' | 'all'): void {
    if (this.activeFilter() === filter) return;
    this.activeFilter.set(filter);
    this.currentPage.set(0);
    this.trigger$.next();
  }

  prevPage(): void {
    if (this.currentPage() === 0) return;
    this.currentPage.update(p => p - 1);
    this.trigger$.next();
  }

  nextPage(): void {
    if (this.currentPage() >= this.totalPages() - 1) return;
    this.currentPage.update(p => p + 1);
    this.trigger$.next();
  }

  reload(): void {
    this.trigger$.next();
  }

  isCurrentUser(entry: LeaderboardEntry): boolean {
    return this.currentUser()?.id === entry.userId;
  }

  rankMedal(rank: number): string {
    const medals: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };
    return medals[rank] ?? String(rank);
  }
}
