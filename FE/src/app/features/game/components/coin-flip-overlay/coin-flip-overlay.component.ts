import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-coin-flip-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/75" [class.cf-fading]="fading()">
      <div class="coin-scene">
        <div class="coin" [style.--final-angle]="finalAngle()">
          <div class="coin__face coin__face--heads">
            <img src="assets/coins/gold-portrait-coin.png" alt="" class="coin__image" />
          </div>
          <div class="coin__face coin__face--tails">
            <img src="assets/coins/gold-token-tail-coin.png" alt="" class="coin__image" />
          </div>
        </div>
      </div>

      @if (showResult()) {
        <div class="cf-result">
          <p class="cf-result__title">{{ result() }}</p>
          <p class="cf-result__copy">
            {{ winnerPlayerId() === myUserId() ? ('GAME.BOARD.YOU_WON_FLIP' | translate) : ('GAME.BOARD.OPPONENT_WON_FLIP' | translate) }}
          </p>
        </div>
      }
    </div>
  `,
  styles: [`
    .coin-scene {
      perspective: 600px;
    }

    .cf-result {
      min-width: min(22rem, calc(100vw - 2rem));
      margin-top: 2rem;
      padding: 1rem 1.25rem;
      border: 1px solid var(--border, rgba(201, 162, 39, .2));
      border-radius: 24px;
      background: var(--bg-card, #0f0f1a);
      text-align: center;
      box-shadow:
        0 0 0 1px rgba(201, 162, 39, .05),
        0 24px 60px rgba(0,0,0,.62),
        inset 0 1px 0 rgba(201,162,39,.1);
    }
    .cf-result__title {
      margin: 0;
      color: var(--gold-light, #e8c547);
      font-family: var(--font-family-base);
      font-size: 1.45rem;
      font-weight: 500;
      letter-spacing: .08em;
    }
    .cf-result__copy {
      margin: .45rem 0 0;
      color: var(--text-secondary, #8a8090);
      font-family: var(--font-family-base);
      font-size: .9rem;
    }

    .coin {
      width: 140px;
      height: 140px;
      position: relative;
      transform-style: preserve-3d;
      animation: coinFlip 2000ms cubic-bezier(0.2, 0, 0.1, 1) forwards;
      animation-fill-mode: both;
    }

    @keyframes coinFlip {
      0%   { transform: rotateY(0deg); }
      100% { transform: rotateY(calc(2520deg + var(--final-angle, 0deg))); }
    }

    .coin__face {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      overflow: hidden;
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
      background: radial-gradient(circle at 35% 35%, #fff0a6, #b8860b);
      border: 2px solid rgba(255, 215, 0, 0.9);
      box-shadow: 0 0 34px rgba(255, 215, 0, 0.65), inset 0 2px 4px rgba(255,255,255,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .coin__face::after {
      content: '';
      position: absolute;
      top: -35%;
      bottom: -35%;
      left: -80%;
      width: 46%;
      transform: rotate(24deg);
      background:
        linear-gradient(
          90deg,
          transparent 0%,
          rgba(255, 255, 255, 0.08) 18%,
          rgba(255, 255, 255, 0.75) 48%,
          rgba(255, 244, 179, 0.4) 62%,
          transparent 100%
        );
      mix-blend-mode: screen;
      pointer-events: none;
      animation: coinGleam 1500ms cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }

    .coin__image {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 50%;
      transform: scale(1.035);
      user-select: none;
      -webkit-user-drag: none;
    }

    .coin__face--tails {
      transform: rotateY(180deg);
    }

    @keyframes coinGleam {
      0%,
      18% {
        left: -80%;
        opacity: 0;
      }
      34% {
        opacity: 0.9;
      }
      62% {
        left: 135%;
        opacity: 0;
      }
      100% {
        left: 135%;
        opacity: 0;
      }
    }

    .cf-fading {
      animation: cfFadeOut 400ms ease-in forwards;
    }

    @keyframes cfFadeOut {
      from { opacity: 1; }
      to   { opacity: 0; }
    }

    @media (prefers-reduced-motion: reduce) {
      .coin__face::after {
        animation: none;
        opacity: 0;
      }
    }
  `],
  host: { class: 'block' },
})
export class CoinFlipOverlayComponent implements OnInit {
  readonly result = input.required<'HEADS' | 'TAILS'>();
  readonly winnerPlayerId = input.required<number>();
  readonly myUserId = input.required<number>();

  readonly dismissed = output<void>();

  readonly showResult = signal(false);
  readonly fading = signal(false);

  readonly finalAngle = computed(() => this.result() === 'HEADS' ? '0deg' : '180deg');

  ngOnInit(): void {
    setTimeout(() => this.showResult.set(true), 2100);
    setTimeout(() => this.fading.set(true), 3300);
    setTimeout(() => this.dismissed.emit(), 3700);
  }
}
