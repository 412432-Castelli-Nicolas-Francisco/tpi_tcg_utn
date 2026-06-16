import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  input,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

/**
 * Full-screen overlay shown to the player whose hand is being revealed.
 * Blocks all input while the opponent views the modal.
 * Auto-hides when the server deadline passes (the BE timer handles the ACK).
 */
@Component({
  selector: 'app-mulligan-waiting-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="mw-backdrop">
      <div class="mw-box">
        <div class="mw-spinner" aria-hidden="true"></div>
        <p class="mw-text">
          {{ 'GAME.BOARD.MULLIGAN_REVEAL_WAITING' | translate: { seconds: secondsLeft() } }}
        </p>
      </div>
    </div>
  `,
  styles: [`
    :host { display: block; }

    .mw-backdrop {
      position: fixed;
      inset: 0;
      z-index: 255;
      display: flex;
      align-items: center;
      justify-content: center;
      background: rgba(4, 4, 10, .72);
      backdrop-filter: blur(2px);
      pointer-events: all;
      animation: mwFadeIn .2s ease both;
    }

    @keyframes mwFadeIn {
      from { opacity: 0; }
      to   { opacity: 1; }
    }

    .mw-box {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1rem;
      padding: 1.6rem 2.4rem;
      background: var(--bg-card, #0f0f1a);
      border: 1px solid rgba(201, 162, 39, .18);
      border-radius: 16px;
      box-shadow:
        0 0 0 1px rgba(201, 162, 39, .05),
        0 24px 60px rgba(0, 0, 0, .6),
        inset 0 1px 0 rgba(201, 162, 39, .08);
    }

    .mw-spinner {
      width: 36px;
      height: 36px;
      border-radius: 50%;
      border: 3px solid rgba(201, 162, 39, .18);
      border-top-color: var(--gold-light, #e8c547);
      animation: mwSpin .9s linear infinite;
    }

    @keyframes mwSpin {
      to { transform: rotate(360deg); }
    }

    .mw-text {
      margin: 0;
      font-family: var(--font-family-base);
      font-size: .95rem;
      color: var(--text-secondary, #8a8090);
      text-align: center;
    }

    @media (prefers-reduced-motion: reduce) {
      .mw-spinner { animation: none; border-top-color: var(--gold-light, #e8c547); }
    }
  `],
  host: { class: 'block' },
})
export class MulliganWaitingOverlayComponent implements OnInit, OnDestroy {
  readonly deadlineEpochMs = input.required<number>();

  readonly secondsLeft = signal(0);

  private ticker?: ReturnType<typeof setInterval>;

  ngOnInit(): void {
    this.updateCountdown();
    this.ticker = setInterval(() => this.updateCountdown(), 100);
  }

  ngOnDestroy(): void {
    clearInterval(this.ticker);
  }

  private updateCountdown(): void {
    const s = Math.max(0, Math.ceil((this.deadlineEpochMs() - Date.now()) / 1000));
    this.secondsLeft.set(s);
  }
}
