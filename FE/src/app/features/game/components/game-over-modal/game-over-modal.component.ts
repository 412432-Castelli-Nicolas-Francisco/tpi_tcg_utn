import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { MatchResultPayload } from '../../game-board/game.models';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LobbyTransitionService } from '../../services/lobby-transition.service';
import { GameModalComponent } from '../game-modal/game-modal.component';
import { A11yModule } from '@angular/cdk/a11y';

@Component({
  selector: 'app-game-over-modal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe, GameModalComponent, A11yModule],
  template: `
    <app-game-modal
      titleId="game-over-title"
      descriptionId="game-over-reason"
      size="medium"
      [tone]="isWinner() ? 'success' : 'danger'"
    >
      <span game-modal-eyebrow class="game-modal-eyebrow">
        {{ 'GAME.OVER.MATCH_COMPLETE' | translate }}
      </span>
      <h2
        game-modal-title
        id="game-over-title"
        class="game-modal-title go-result"
        [class.go-win]="isWinner()"
        [class.go-loss]="!isWinner()"
      >
        {{ isWinner() ? ('GAME.OVER.YOU_WIN' | translate) : ('GAME.OVER.YOU_LOSE' | translate) }}
      </h2>
      <p game-modal-description id="game-over-reason" class="game-modal-description">
        {{ reasonLabel() }}
      </p>

      <div class="go-content">
        @if (matchResult(); as result) {
          <div class="go-rewards">
            @if (isRanked()) {
              <div>
                <span>{{ 'GAME.OVER.RATING_LABEL' | translate }}</span>
                <strong>{{ result.ratingAfter }} ({{ signed(result.ratingDelta) }})</strong>
              </div>
              <div>
                <span>{{ 'GAME.OVER.LEAGUE_LABEL' | translate }}</span>
                <strong>{{ result.leagueAfter }}</strong>
              </div>
            }
            <div>
              <span>{{ 'GAME.OVER.XP_LABEL' | translate }}</span>
              <strong>+{{ result.awardedXp }}</strong>
            </div>
            <div>
              <span>{{ 'GAME.OVER.LEVEL_LABEL' | translate }}</span>
              <strong>{{ result.levelAfter }}</strong>
            </div>
          </div>
          <p class="go-xp-detail">
            {{ 'GAME.OVER.XP_BREAKDOWN' | translate: { baseXp: result.baseXp, koXp: result.koXp, dailyXp: result.dailyXp, dailyCap: result.dailyCap } }}
          </p>
        }
      </div>

      <div game-modal-actions class="game-modal-actions">
        <button
          class="game-modal-button game-modal-button--primary"
          type="button"
          cdkFocusInitial
          (click)="exit()"
        >
          {{ 'GAME.OVER.BACK_TO_LOBBY' | translate }}
        </button>
      </div>
    </app-game-modal>
  `,
  styles: [`
    .go-result {
      font-size: clamp(1.8rem, 7vw, 2.6rem);
    }
    .go-win  { color: #86efac; }
    .go-loss { color: #fca5a5; }
    .go-content { text-align: center; }
    .go-rewards {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: .6rem;
    }
    .go-rewards div {
      display: flex;
      flex-direction: column;
      gap: .3rem;
      padding: .8rem .65rem;
      border: 1px solid rgba(255, 255, 255, .085);
      border-radius: .75rem;
      background: rgba(255, 255, 255, .025);
    }
    .go-rewards span { color: #9ca3af; font-size: .66rem; font-weight: 400; letter-spacing: .08em; text-transform: uppercase; }
    .go-rewards strong { color: #fef3c7; font-size: 1rem; }
    .go-xp-detail { color: #9ca3af; font-size: .74rem; line-height: 1.5; margin: .85rem 0 0; }
  `],
  host: { class: 'block' },
})
export class GameOverModalComponent {
  private readonly lobbyTransition = inject(LobbyTransitionService);
  private readonly translate = inject(TranslateService);

  readonly winnerId = input.required<number>();
  readonly reason = input.required<string>();
  readonly myUserId = input.required<number>();
  readonly matchResult = input<MatchResultPayload | null>(null);
  readonly matchType = input<string>('PVE');

  readonly isWinner = computed(() => this.winnerId() === this.myUserId());
  readonly isRanked = computed(() => this.matchType() === 'QUEUE');

  readonly reasonLabel = computed(() => {
    const r = this.reason();
    if (r === 'CONCEDE') {
      return this.isWinner()
        ? this.translate.instant('GAME.OVER.REASON_CONCEDED')
        : this.translate.instant('GAME.OVER.REASON_CONCEDED_YOU');
    }
    const key = `GAME.OVER.REASON_${r}`;
    const translated = this.translate.instant(key);
    return translated !== key ? translated : r;
  });

  signed(value: number): string {
    return value > 0 ? `+${value}` : String(value);
  }

  exit(): void {
    this.lobbyTransition.navigateToLobby();
  }
}
