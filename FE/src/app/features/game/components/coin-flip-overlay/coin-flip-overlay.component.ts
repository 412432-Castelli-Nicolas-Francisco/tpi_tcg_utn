import {
  ChangeDetectionStrategy,
  Component,
  OnDestroy,
  OnInit,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { CoinFace, CoinFlipVariant } from '../../services/coin-flip-overlay.service';

@Component({
  selector: 'app-coin-flip-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div
      class="cf-backdrop"
      [class.cf-fading]="fading()"
      [class.cf-backdrop--small]="variant() === 'small'"
    >
      @if (headerText(); as h) {
        <p class="cf-header">{{ h }}</p>
      } @else if (headerKey(); as hk) {
        <p class="cf-header">{{ hk | translate: (headerParams() ?? {}) }}</p>
      }

      @if (showSideAssignment()) {
        <div class="cf-sides">
          <span class="cf-side cf-side--mine">
            {{ 'GAME.COIN_FLIP.YOUR_SIDE' | translate: { face: (faceKey(myFace()!) | translate) } }}
          </span>
          <span class="cf-side cf-side--opp">
            {{ 'GAME.COIN_FLIP.OPPONENT_SIDE' | translate: { face: (faceKey(opponentFace()!) | translate) } }}
          </span>
        </div>
      }

      <div class="coin-scene" [class.coin-scene--small]="variant() === 'small'">
        <div
          class="coin"
          [class.coin--small]="variant() === 'small'"
          [class.coin--flipping]="flipping()"
          [style.--final-angle]="finalAngle()"
          [style.--flip-duration]="flipDurationMs() + 'ms'"
        >
          <div class="coin__face coin__face--heads">
            <img src="assets/coins/gold-portrait-coin.webp" alt="" class="coin__image" />
          </div>
          <div class="coin__face coin__face--tails">
            <img src="assets/coins/gold-token-tail-coin.webp" alt="" class="coin__image" />
          </div>
        </div>
      </div>

      @if (isMulti() && chips().length > 0) {
        <div class="cf-chips" aria-hidden="true">
          @for (chip of chips(); track $index) {
            <span class="cf-chip" [class.cf-chip--heads]="chip === 'HEADS'" [class.cf-chip--tails]="chip === 'TAILS'">
              {{ chip === 'HEADS' ? ('GAME.COIN_FLIP.HEADS' | translate) : ('GAME.COIN_FLIP.TAILS' | translate) }}
            </span>
          }
        </div>
      }

      @if (showResult()) {
        <div class="cf-result" [class.cf-result--small]="variant() === 'small'">
          <p class="cf-result__title">{{ resultTitle() }}</p>
          @if (subtitleText(); as st) {
            <p class="cf-result__copy">{{ st }}</p>
          } @else if (subtitleKey(); as sk) {
            <p class="cf-result__copy">{{ sk | translate: (subtitleParams() ?? {}) }}</p>
          } @else if (firstTurnSubtitleKey(); as ftk) {
            <p class="cf-result__copy">{{ ftk | translate }}</p>
          }
        </div>
      }
    </div>
  `,
  styles: [`
    .cf-backdrop {
      position: fixed;
      inset: 0;
      z-index: 50;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 1.2rem;
      background: rgba(0,0,0,.75);
    }
    .cf-backdrop--small {
      background: rgba(0,0,0,.55);
      gap: .85rem;
    }

    .cf-header {
      margin: 0 1rem;
      max-width: min(34rem, calc(100vw - 2rem));
      color: var(--gold-light, #e8c547);
      font-family: var(--font-family-base);
      font-size: 1.05rem;
      font-weight: 500;
      letter-spacing: .04em;
      text-align: center;
      text-shadow: 0 2px 8px rgba(0,0,0,.6);
    }

    .cf-result {
      min-width: min(22rem, calc(100vw - 2rem));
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
    .cf-result--small {
      min-width: min(18rem, calc(100vw - 2rem));
      padding: .6rem .9rem;
      border-radius: 18px;
    }
    .cf-result__title {
      margin: 0;
      color: var(--gold-light, #e8c547);
      font-family: var(--font-family-base);
      font-size: 1.45rem;
      font-weight: 500;
      letter-spacing: .08em;
    }
    .cf-result--small .cf-result__title { font-size: 1.1rem; }
    .cf-result__copy {
      margin: .45rem 0 0;
      color: var(--text-secondary, #8a8090);
      font-family: var(--font-family-base);
      font-size: .9rem;
    }
    .cf-result--small .cf-result__copy { font-size: .82rem; margin-top: .3rem; }

    .coin-scene { perspective: 600px; }
    .coin-scene--small { perspective: 420px; }

    .coin {
      width: 140px;
      height: 140px;
      position: relative;
      transform-style: preserve-3d;
      animation: coinFlip var(--flip-duration, 2000ms) cubic-bezier(0.2, 0, 0.1, 1) forwards;
      animation-fill-mode: both;
      animation-play-state: paused;
    }
    .coin--small { width: 84px; height: 84px; }
    .coin--flipping { animation-play-state: running; }

    @keyframes coinFlip {
      0%   { transform: rotateY(0deg); }
      100% { transform: rotateY(calc(2520deg + var(--final-angle, 0deg))); }
    }

    .coin__face {
      position: absolute;
      inset: 0;
      border-radius: 50%;
      overflow: hidden;
      clip-path: circle(50% at 50% 50%);
      -webkit-clip-path: circle(50% at 50% 50%);
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
      background: radial-gradient(circle at 35% 35%, #fff0a6, #b8860b);
      border: 2px solid rgba(255, 215, 0, 0.9);
      box-shadow: 0 0 34px rgba(255, 215, 0, 0.65), inset 0 2px 4px rgba(255,255,255,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .coin--small .coin__face { box-shadow: 0 0 22px rgba(255,215,0,.55), inset 0 1px 3px rgba(255,255,255,.3); }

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

    .coin__face--tails { transform: rotateY(180deg); }

    @keyframes coinGleam {
      0%, 18% { left: -80%; opacity: 0; }
      34%     { opacity: 0.9; }
      62%     { left: 135%; opacity: 0; }
      100%    { left: 135%; opacity: 0; }
    }

    .cf-sides {
      display: flex;
      gap: .75rem;
      justify-content: center;
      flex-wrap: wrap;
      max-width: min(34rem, calc(100vw - 2rem));
    }
    .cf-side {
      font-family: var(--font-family-base);
      font-size: .85rem;
      font-weight: 600;
      letter-spacing: .06em;
      padding: .35rem .85rem;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,.14);
      background: rgba(0,0,0,.5);
      color: #fff;
    }
    .cf-side--mine { color: #ffd86b; border-color: rgba(255,216,107,.5); }
    .cf-side--opp { color: #a4b6c4; border-color: rgba(164,182,196,.4); }

    .cf-fading { animation: cfFadeOut 400ms ease-in forwards; }

    @keyframes cfFadeOut {
      from { opacity: 1; }
      to   { opacity: 0; }
    }

    .cf-chips {
      display: flex;
      flex-wrap: wrap;
      gap: .35rem;
      justify-content: center;
      max-width: min(28rem, calc(100vw - 2rem));
    }
    .cf-chip {
      font-family: var(--font-family-base);
      font-size: .72rem;
      font-weight: 600;
      letter-spacing: .08em;
      padding: .2rem .55rem;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,.12);
      background: rgba(0,0,0,.45);
      color: #fff;
      animation: cfChipPop 220ms ease-out both;
    }
    .cf-chip--heads { color: #ffd86b; border-color: rgba(255,216,107,.4); }
    .cf-chip--tails { color: #a4b6c4; border-color: rgba(164,182,196,.4); }
    @keyframes cfChipPop {
      from { transform: scale(.6); opacity: 0; }
      to   { transform: scale(1);  opacity: 1; }
    }

    @media (prefers-reduced-motion: reduce) {
      .coin__face::after { animation: none; opacity: 0; }
    }
  `],
  host: { class: 'block' },
})
export class CoinFlipOverlayComponent implements OnInit, OnDestroy {
  /** Single-flip result; if `results` is also provided, `results` wins. */
  readonly result = input<CoinFace | null>(null);
  /** Multi-flip ordered results (one or many faces). */
  readonly results = input<readonly CoinFace[] | null>(null);

  readonly variant = input<CoinFlipVariant>('large');
  readonly winnerPlayerId = input<number | null>(null);
  readonly myUserId = input<number>(0);
  /** FIRST_TURN side assignment: which face means each player wins. */
  readonly myFace = input<CoinFace | null>(null);
  readonly opponentFace = input<CoinFace | null>(null);

  /** Optional pre-translated strings (take precedence over keys). */
  readonly headerText = input<string | null>(null);
  readonly subtitleText = input<string | null>(null);
  /** Optional i18n keys (resolved by translate pipe). */
  readonly headerKey = input<string | null>(null);
  readonly subtitleKey = input<string | null>(null);
  readonly headerParams = input<Record<string, unknown> | null>(null);
  readonly subtitleParams = input<Record<string, unknown> | null>(null);

  readonly dismissed = output<void>();

  readonly chips = signal<CoinFace[]>([]);
  readonly showResult = signal(false);
  readonly fading = signal(false);
  readonly flipping = signal(false);
  /** Final angle of the current flip animation (0deg=heads, 180deg=tails). */
  readonly finalAngle = signal<'0deg' | '180deg'>('0deg');
  readonly flipDurationMs = signal(2000);

  private readonly timers: ReturnType<typeof setTimeout>[] = [];

  readonly isMulti = computed(() => (this.results()?.length ?? 0) > 1);

  readonly showSideAssignment = computed(() =>
    this.variant() === 'large' && this.myFace() !== null && this.opponentFace() !== null
  );

  faceKey(face: CoinFace): string {
    return face === 'HEADS' ? 'GAME.COIN_FLIP.HEADS' : 'GAME.COIN_FLIP.TAILS';
  }

  /** Resolved face used to compute legacy "you won the flip" copy on large. */
  private readonly effectiveSingleResult = computed<CoinFace>(() => {
    const arr = this.results();
    if (arr && arr.length === 1) return arr[0];
    return (this.result() ?? 'HEADS');
  });

  readonly resultTitle = computed<string>(() => {
    const arr = this.results();
    if (arr && arr.length > 1) {
      const heads = arr.filter((c) => c === 'HEADS').length;
      return `${heads} / ${arr.length}`;
    }
    return this.effectiveSingleResult();
  });

  ngOnInit(): void {
    const seq = this.flipSequence();
    if (seq.length === 0) {
      this.scheduleEnd(0);
      return;
    }
    this.runFlipSequence(seq);
  }

  ngOnDestroy(): void {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.length = 0;
  }

  private flipSequence(): CoinFace[] {
    const arr = this.results();
    if (arr && arr.length > 0) return [...arr];
    const single = this.result();
    return single ? [single] : [];
  }

  /**
   * Plays N coin flips back-to-back on the same coin. For N=1 keeps the
   * cinematic 2s duration; for multi shrinks per-flip time so the longest
   * sequences still fit inside the EventSequencer 6s safety window.
   */
  private runFlipSequence(seq: CoinFace[]): void {
    const n = seq.length;
    const perFlipMs = n === 1 ? 2000 : Math.max(350, Math.floor(2200 / n));
    this.flipDurationMs.set(perFlipMs);

    let cursor = 0;
    const runNext = (): void => {
      if (cursor >= n) {
        const showDelay = this.variant() === 'small' ? 180 : 200;
        this.timers.push(setTimeout(() => this.showResult.set(true), showDelay));
        const totalLinger = this.variant() === 'small' ? 1100 : 1400;
        this.timers.push(setTimeout(() => this.fading.set(true), showDelay + totalLinger));
        this.timers.push(setTimeout(() => this.dismissed.emit(), showDelay + totalLinger + 400));
        return;
      }
      const face = seq[cursor++];
      this.finalAngle.set(face === 'HEADS' ? '0deg' : '180deg');
      // Re-trigger the CSS animation by toggling the class off then on.
      this.flipping.set(false);
      this.timers.push(setTimeout(() => {
        this.flipping.set(true);
        this.timers.push(setTimeout(() => {
          this.chips.update((cs) => [...cs, face]);
          // Tiny gap so the previous animation visibly settles before the next starts.
          this.timers.push(setTimeout(runNext, n === 1 ? 0 : 120));
        }, perFlipMs));
      }, 20));
    };
    runNext();
  }

  private scheduleEnd(delay: number): void {
    this.timers.push(setTimeout(() => this.dismissed.emit(), delay));
  }

  /** Legacy helper kept for the FIRST_TURN large variant to render the
   *  "you won / opponent won the flip" subtitle when no explicit subtitle is supplied. */
  readonly firstTurnSubtitleKey = computed(() => {
    if (this.subtitleText() || this.subtitleKey()) return null;
    if (this.winnerPlayerId() == null) return null;
    return this.winnerPlayerId() === this.myUserId()
      ? 'GAME.BOARD.YOU_WON_FLIP'
      : 'GAME.BOARD.OPPONENT_WON_FLIP';
  });
}
