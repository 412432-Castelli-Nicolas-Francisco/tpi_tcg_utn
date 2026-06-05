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
    <div class="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/75">
      <div class="coin-scene">
        <div class="coin" [style.--final-angle]="finalAngle()">
          <div class="coin__face coin__face--heads">
            <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-14 h-14">
              <circle cx="32" cy="32" r="28" fill="none" stroke="#7a5200" stroke-width="2"/>
              <circle cx="32" cy="32" r="10" fill="#7a5200"/>
              <path d="M32 12 L35 22 L32 20 L29 22 Z" fill="#7a5200"/>
              <path d="M32 52 L35 42 L32 44 L29 42 Z" fill="#7a5200"/>
              <path d="M12 32 L22 29 L20 32 L22 35 Z" fill="#7a5200"/>
              <path d="M52 32 L42 29 L44 32 L42 35 Z" fill="#7a5200"/>
            </svg>
          </div>
          <div class="coin__face coin__face--tails">
            <svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" class="w-14 h-14">
              <circle cx="32" cy="32" r="28" fill="none" stroke="#7a5200" stroke-width="2"/>
              <polygon points="32,10 36,24 50,24 39,33 43,47 32,38 21,47 25,33 14,24 28,24" fill="#7a5200"/>
            </svg>
          </div>
        </div>
      </div>

      @if (showResult()) {
        <div class="mt-10 text-center">
          <p class="text-3xl font-bold text-yellow-300 tracking-wide">{{ result() }}</p>
          <p class="mt-2 text-lg text-gray-200">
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
      backface-visibility: hidden;
      -webkit-backface-visibility: hidden;
      background: radial-gradient(circle at 35% 35%, #ffd700, #b8860b);
      border: 4px solid #ffd700;
      box-shadow: 0 0 32px rgba(255, 215, 0, 0.7), inset 0 2px 4px rgba(255,255,255,0.3);
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .coin__face--tails {
      transform: rotateY(180deg);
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

  readonly finalAngle = computed(() => this.result() === 'HEADS' ? '0deg' : '180deg');

  ngOnInit(): void {
    setTimeout(() => this.showResult.set(true), 2100);
    setTimeout(() => this.dismissed.emit(), 2500);
  }
}
