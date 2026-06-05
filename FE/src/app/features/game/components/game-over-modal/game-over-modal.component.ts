import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-game-over-modal',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="go-backdrop">
      <div class="go-box">
        <p class="go-result" [class.go-win]="isWinner()" [class.go-loss]="!isWinner()">
          {{ isWinner() ? ('GAME.OVER.YOU_WIN' | translate) : ('GAME.OVER.YOU_LOSE' | translate) }}
        </p>
        <p class="go-reason">{{ reasonLabel() }}</p>
        <button class="go-btn" (click)="exit()">{{ 'GAME.OVER.BACK_TO_LOBBY' | translate }}</button>
      </div>
    </div>
  `,
  styles: [`
    .go-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(0, 0, 0, 0.82);
      z-index: 300;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: fadein 0.2s ease;
    }
    @keyframes fadein {
      from { opacity: 0; }
      to   { opacity: 1; }
    }
    .go-box {
      background: #1a1a2e;
      border: 2px solid #c9a227;
      border-radius: 1rem;
      padding: 3rem 2.5rem;
      text-align: center;
      width: 90%;
      max-width: 380px;
    }
    .go-result {
      font-family: 'Cinzel', serif;
      font-size: 2.5rem;
      font-weight: 700;
      margin: 0 0 1rem;
    }
    .go-win  { color: #22c55e; }
    .go-loss { color: #ef4444; }
    .go-reason {
      color: #9ca3af;
      font-size: 1rem;
      margin: 0 0 2rem;
    }
    .go-btn {
      min-height: 38px;
      padding: 0.6rem 2rem;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      border: 1px solid rgba(251, 191, 36, .62);
      border-radius: 7px;
      font-weight: 900;
      font-size: .86rem;
      cursor: pointer;
      transition: background 0.15s, border-color 0.15s;
    }
    .go-btn:hover { background: rgba(251, 191, 36, .14); border-color: rgba(251, 191, 36, .9); }
  `],
  host: { class: 'block' },
})
export class GameOverModalComponent {
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  readonly winnerId = input.required<number>();
  readonly reason = input.required<string>();
  readonly myUserId = input.required<number>();

  readonly isWinner = computed(() => this.winnerId() === this.myUserId());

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

  exit(): void {
    this.router.navigate(['/launcher/play']);
  }
}
