import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-prize-stack',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div
      class="stack"
      [class.stack--actionable]="canTake()"
      [attr.data-tooltip]="prizeTooltip()"
      [attr.aria-label]="prizeTooltip()">
      <div class="pile">
        @for (i of pileIndexes(); track i) {
          <div class="card-back" [class.leaving]="leavingIndex() === i" [style.--i]="i">
            <img src="/card-back.png" alt="" aria-hidden="true">
          </div>
        }
        @if (count() === 0) { <div class="empty">—</div> }
      </div>

      <div class="prize-controls">
        <div class="badge">
          <span class="label">{{ 'GAME.BOARD.PRIZE_CARDS' | translate }}</span>
          <span class="count">{{ count() }}</span>
        </div>
        <button
          class="take-prize"
          type="button"
          [disabled]="!canTake()"
          [attr.aria-label]="canTake() ? ('GAME.BOARD.TAKE_PRIZE' | translate) : ('GAME.BOARD.TAKE_PRIZE_UNAVAILABLE' | translate)"
          (click)="onTakePrize()">
          {{ 'GAME.BOARD.TAKE_PRIZE' | translate }}
        </button>
      </div>
    </div>
  `,
  styles: [`
    .stack {
      position: relative;
      display: block;
      width: 100%;
      height: 100%;
      color: inherit;
    }
    .stack--actionable .pile { animation: pulse 1.4s infinite; }
    .stack::after {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      top: calc(100% + 8px);
      width: max-content;
      max-width: 210px;
      transform: translate(-50%, -8px);
      padding: 6px 8px;
      border: 1px solid rgba(251, 191, 36, .65);
      border-radius: 6px;
      background: rgba(8, 13, 28, .96);
      color: #f8fafc;
      font-size: .64rem;
      font-weight: 600;
      line-height: 1.25;
      text-align: center;
      box-shadow: 0 10px 24px rgba(0,0,0,.55), 0 0 12px rgba(251,191,36,.18);
      opacity: 0;
      pointer-events: none;
      transition: opacity .14s ease, transform .14s ease;
      white-space: normal;
      z-index: 30;
    }
    .stack:hover::after,
    .stack:focus-within::after {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    .pile {
      position: relative;
      width: calc(var(--resource-card-w, 56px) + 60px);
      height: calc(var(--resource-card-w, 56px) * 1.43);
      margin-inline: auto;
      flex: 0 0 auto;
    }
    .card-back {
      position: absolute; top: 0; left: 0;
      width: var(--resource-card-w, 56px);
      height: calc(var(--resource-card-w, 56px) * 1.43);
      border-radius: 8px;
      background: var(--prize-back, #05070c);
      border: 2px solid #c9a227;
      transform: translateX(calc(var(--i) * 12px));
      animation: prize-spread 600ms ease-out both;
      box-shadow: 0 4px 10px rgba(0,0,0,.45), var(--prize-edge-shadow, 3px 3px 0 rgba(0,0,0,.50));
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }
    .card-back::before {
      content: '';
      position: absolute; inset: 0;
      border-radius: 6px;
      background: linear-gradient(135deg, rgba(255,255,255,0.09) 0%, transparent 50%);
      pointer-events: none;
      z-index: 1;
    }
    .card-back img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      pointer-events: none;
    }
    .card-back.leaving { animation: prize-leave 500ms ease-out forwards; z-index: 10; }
    :host(.side--player) .card-back {
      --prize-back: linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 60%, #0f172a 100%);
      --prize-edge-shadow: 3px 3px 0 rgba(0,0,0,.55);
    }
    /* Keep both prize piles centered consistently inside their zones. */
    :host(.side--player) .stack {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    :host(.side--player) .pile {
      transform: translateY(5%);
    }
    :host(.side--opponent) .card-back {
      --prize-back: linear-gradient(135deg, #7f1d1d 0%, #450a0a 60%, #1a0a0a 100%);
      --prize-edge-shadow: -3px -3px 0 rgba(0,0,0,.50);
    }
    .empty {
      width: var(--resource-card-w, 56px);
      height: calc(var(--resource-card-w, 56px) * 1.43);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #6b7280;
      border: 1px dashed #4b5563;
      border-radius: 6px;
    }

    .prize-controls {
      position: absolute;
      top: calc(100% + 4px);
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      align-items: center;
      gap: 6px;
      width: max-content;
    }
    :host(.side--player) .prize-controls {
      top: auto;
      bottom: calc(100% + 4px);
    }

    /* Notebook boards place prize zones flush against the left edge. Keep the
       controls inside that zone instead of centering their full width outside
       the viewport. */
    @media (min-width: 821px) and (max-width: 1500px),
           (min-width: 821px) and (max-height: 820px) {
      .prize-controls {
        left: 0;
        transform: none;
      }

      :host(.side--player) .prize-controls {
        left: 0;
      }
    }
    .badge { display: flex; flex-direction: column; align-items: center; padding: 2px 8px; background: rgba(0,0,0,.6); border: 1px solid var(--cta-yellow); border-radius: 4px; color: var(--cta-yellow); line-height: 1; }
    .label { font-size: .55rem; font-weight: 500; letter-spacing: .1em; }
    .count { font-size: 1.4rem; font-weight: 600; }

    .take-prize {
      min-width: 72px;
      height: 32px;
      padding: 0 8px;
      border: 1px solid rgba(251, 191, 36, .58);
      border-radius: 6px;
      background: rgba(15, 23, 42, .9);
      color: #fef3c7;
      font-size: .64rem;
      font-weight: 700;
      line-height: 1;
      text-transform: uppercase;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,.42), inset 0 1px 0 rgba(255,255,255,.07);
      transition: transform .12s ease, background .12s ease, border-color .12s ease, opacity .12s ease;
    }
    .take-prize:hover:not(:disabled) {
      transform: translateY(-1px);
      background: rgba(251, 191, 36, .14);
      border-color: rgba(251, 191, 36, .9);
    }
    .take-prize:active:not(:disabled) { transform: translateY(0) scale(.98); }
    .take-prize:disabled {
      cursor: not-allowed;
      opacity: .42;
      filter: grayscale(.45);
      box-shadow: none;
    }

    @keyframes pulse {
      0%, 100% { filter: brightness(1); }
      50% { filter: brightness(1.4) drop-shadow(0 0 8px var(--cta-yellow)); }
    }
    @keyframes prize-spread {
      from { transform: translateX(0) translateY(0); }
      to   { transform: translateX(calc(var(--i) * 12px)); }
    }
    @keyframes prize-leave {
      to { transform: translateX(52px) translateY(32px) scale(1.1); opacity: 0; }
    }

    @media (max-width: 640px) {
      .stack::after {
        display: none;
      }

      .pile {
        width: calc(var(--resource-card-w, 46px) + 42px);
      }

      .card-back {
        border-width: 1px;
        border-radius: 6px;
        transform: translateX(calc(var(--i) * 8px)) translateY(calc(var(--i) * -1px));
      }

      :host(.side--player) .pile {
        transform: translateY(5%);
      }

      .prize-controls {
        gap: 4px;
      }

      :host(.side--player) .prize-controls {
        bottom: calc(100% + 2px);
      }

      .badge {
        padding: 2px 6px;
      }

      .label {
        display: none;
      }

      .count {
        font-size: 1rem;
      }

      .take-prize {
        min-width: 68px;
        height: 36px;
        padding-inline: 8px;
        border-radius: 8px;
        font-size: .58rem;
      }

      .take-prize:disabled {
        display: none;
      }
    }
  `],
  host: {
    class: 'block',
    style: 'width: 100%; height: 100%;',
    '[class.side--player]': 'side() === "player"',
    '[class.side--opponent]': 'side() === "opponent"',
  },
})
export class PrizeStackComponent {
  private readonly translate = inject(TranslateService);
  readonly count = input<number>(0);
  readonly canTake = input<boolean>(false);
  readonly side = input<'player' | 'opponent'>('opponent');
  readonly takePrize = output<void>();
  readonly leavingIndex = signal<number>(-1);

  private _takePrizeDebounceHandle: ReturnType<typeof setTimeout> | null = null;

  readonly pileIndexes = computed(() => {
    const visibleCount = Math.min(this.count(), 6);
    const indexes = Array.from({ length: visibleCount }, (_, i) => i);
    const leaving = this.leavingIndex();

    if (leaving >= visibleCount && leaving < 6) {
      indexes.push(leaving);
    }

    return indexes;
  });

  constructor() {
    let prev = this.count();

    effect(() => {
      const current = this.count();

      if (current < prev) {
        this.leavingIndex.set(prev - 1);
        setTimeout(() => this.leavingIndex.set(-1), 500);
      }

      prev = current;
    });
  }

  onTakePrize(): void {
    if (!this.canTake() || this._takePrizeDebounceHandle !== null) return;
    this.takePrize.emit();
    // Prevent double-clicks / race with KO animation unlocking canTake.
    this._takePrizeDebounceHandle = setTimeout(() => {
      this._takePrizeDebounceHandle = null;
    }, 500);
  }

  prizeTooltip(): string {
    if (this.canTake()) return this.translate.instant('GAME.BOARD.PRIZE_TOOLTIP_TAKE', { count: this.count() });
    return this.translate.instant('GAME.BOARD.PRIZE_TOOLTIP', { count: this.count() });
  }
}
