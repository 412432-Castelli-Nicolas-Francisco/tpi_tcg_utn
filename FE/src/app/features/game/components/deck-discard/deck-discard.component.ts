import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal } from '@angular/core';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-deck-discard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslatePipe],
  template: `
    <div class="dd" [class.dd--opponent]="side() === 'opponent'">

      <!-- Discard pile (inside, closer to centre) -->
      <div class="pile pile--discard"
           [class.pile--clickable]="resolvedDiscardSize() > 0"
           [attr.data-tooltip]="discardTooltip()"
           [attr.aria-label]="'GAME.BOARD.DISCARD_COUNT' | translate: { count: resolvedDiscardSize() }"
           (click)="onDiscardClick()">
        <span class="pile__label">{{ 'GAME.BOARD.DISCARD_PILE' | translate }}</span>
        <div class="card-slot">
          @if (topDiscardUrl(); as url) {
            <img
              class="card-img"
              [src]="url"
              alt=""
              (error)="onImgError()"
              draggable="false" />
          } @else {
            <div class="card-empty">
              <span class="card-empty__glyph">∅</span>
            </div>
          }
        </div>
        <span class="badge badge--discard">{{ resolvedDiscardSize() }}</span>
      </div>

      <!-- Deck pile (outside) -->
      <div class="pile pile--deck"
           [class.deck-shuffling]="isShuffleAnimating()"
           [style.--deck-layer-gap.px]="deckLayerGapPx()"
           [style.--deck-settle-y.px]="deckSettleYPx()"
           [attr.data-tooltip]="deckTooltip()"
           [attr.aria-label]="'GAME.BOARD.DECK_COUNT' | translate: { count: deckSize() }">
        <span class="pile__label">{{ 'GAME.BOARD.PLAYER_DECK' | translate }}</span>
        <div class="card-slot">
          @if (deckSize() > 0) {
            @for (i of deckLayers(); track i) {
              <div class="card-back"
                   [class.card-back--shuffle]="isShuffleAnimating()"
                   [style.--i]="i"
                   [style.--delay]="i * 35 + 'ms'">
                <img src="/card-back.png" alt="" aria-hidden="true">
              </div>
            }
          } @else {
            <div class="card-empty">
              <span class="card-empty__glyph">∅</span>
            </div>
          }
        </div>
        <span class="badge badge--deck">{{ deckSize() }}</span>
      </div>

    </div>
  `,
  styles: [`
    :host { display: block; width: 100%; height: 100%; }

    .dd {
      width: 100%; height: 100%;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: clamp(.35rem, .8vw, .7rem);
      padding: .25rem;
      box-sizing: border-box;
    }

    .pile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: .25rem;
    }
    .pile::after {
      content: attr(data-tooltip);
      position: absolute;
      left: 50%;
      top: calc(100% + 8px);
      width: max-content;
      max-width: 220px;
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
    .pile:hover::after {
      opacity: 1;
      transform: translate(-50%, 0);
    }

    .pile__label {
      padding: 0;
      border: 0;
      background: transparent;
      font-size: .55rem;
      font-weight: 600;
      letter-spacing: .12em;
      color: rgba(248, 250, 252, .9);
      text-shadow: 0 1px 3px rgba(0,0,0,.9);
    }
    /* Player side: nudge the DECK/DISCARD label 3vh up without affecting
       the rest of the pile layout. */
    .dd:not(.dd--opponent) .pile__label {
      transform: translateY(-3vh);
    }

    /* A 13-inch viewport is wide enough to keep the desktop board but not
       tall enough for the desktop label offset. Anchor both labels to their
       piles so Mazo and Pila de descarte remain aligned on either side. */
    @media (min-width: 821px) and (max-width: 1500px),
           (min-width: 821px) and (max-height: 820px) {
      .pile__label,
      .dd:not(.dd--opponent) .pile__label {
        width: min-content;
        min-width: 4.5rem;
        text-align: center;
        line-height: 1.15;
        transform: none;
      }

      .dd:not(.dd--opponent) .pile__label {
        order: 2;
      }
    }

    /* Card slot — uses the same resource scale as prizes. */
    .card-slot {
      position: relative;
      width: var(--resource-card-w, 64px);
      aspect-ratio: 2.5 / 3.5;
      overflow: visible;
    }

    /* Vertical stack: gap and settle offset shrink as deckSize decreases. */
    .card-back {
      position: absolute; inset: 0;
      --draw-lift: calc(var(--resource-card-w, 64px) * -1.45);
      --layer-y: calc(var(--deck-settle-y, 0px) + var(--i) * var(--deck-layer-gap, 3px) * -1);
      border-radius: 8px;
      background: var(--deck-back, #05070c);
      border: 2px solid #c9a227;
      box-shadow: 0 4px 10px rgba(0,0,0,.45), var(--card-edge-shadow, 3px 3px 0 rgba(0,0,0,.50));
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      transform: translateY(var(--layer-y));
      transition: transform .26s ease, box-shadow .26s ease;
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
    .dd:not(.dd--opponent) .card-back {
      --deck-back: linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 60%, #0f172a 100%);
      --card-edge-shadow: 3px 3px 0 rgba(0,0,0,.55);
    }
    .dd--opponent .card-back {
      --deck-back: linear-gradient(135deg, #7f1d1d 0%, #450a0a 60%, #1a0a0a 100%);
      --card-edge-shadow: -3px -3px 0 rgba(0,0,0,.50);
    }

    /* Casino shuffle: 3 riffle peaks with progressive amplification + rotation
       jitter on each pass. Each peak spreads the cards further than the last
       before snapping back, reading as 3 fast riffles like a dealer working
       the deck. Total: 1200ms. */
    @keyframes shuffle-riffle {
      0%   { transform: translateY(var(--layer-y)) rotate(0deg); }
      14%  { transform: translateY(calc(var(--layer-y) + var(--i) * -7px - 5px)) rotate(calc(var(--i) * -2deg)); }
      28%  { transform: translateY(calc(var(--layer-y) + var(--i) * 2px - 1px)) rotate(calc(var(--i) * 1deg)); }
      45%  { transform: translateY(calc(var(--layer-y) + var(--i) * -11px - 8px)) rotate(calc(var(--i) * 3deg)); }
      60%  { transform: translateY(calc(var(--layer-y) + var(--i) * 1px)) rotate(calc(var(--i) * -2deg)); }
      78%  { transform: translateY(calc(var(--layer-y) + var(--i) * -14px - 11px)) rotate(calc(var(--i) * -3deg)); }
      92%  { transform: translateY(calc(var(--layer-y) + var(--i) * -4px - 2px)) rotate(calc(var(--i) * 1deg)); }
      100% { transform: translateY(var(--layer-y)) rotate(0deg); }
    }
    .card-back--shuffle {
      animation: shuffle-riffle 1200ms cubic-bezier(.34,1.56,.64,1) both;
      animation-delay: var(--delay, 0ms);
    }

    /* Deck glow pulses 3 times during the shuffle for casino-strip vibes. */
    @keyframes deck-glow-pulse {
      0%, 100% { filter: drop-shadow(0 0 0px rgba(251,191,36,0)); }
      18%      { filter: drop-shadow(0 0 12px rgba(251,191,36,.78)); }
      36%      { filter: drop-shadow(0 0 4px rgba(251,191,36,.3)); }
      54%      { filter: drop-shadow(0 0 14px rgba(251,191,36,.88)); }
      72%      { filter: drop-shadow(0 0 6px rgba(251,191,36,.4)); }
      88%      { filter: drop-shadow(0 0 16px rgba(251,191,36,.95)); }
    }
    .deck-shuffling {
      animation: deck-glow-pulse 1200ms ease-in-out;
    }
    .card-img {
      position: absolute; inset: 0;
      width: 100%; height: 100%;
      object-fit: cover;
      border-radius: 6px;
      border: 1.5px solid #9ca3af;
      box-shadow: 0 2px 6px rgba(0,0,0,.55);
    }

    .card-empty {
      position: absolute; inset: 0;
      border-radius: 6px;
      border: 1.5px dashed rgba(156, 163, 175, .55);
      display: grid; place-items: center;
      color: rgba(156, 163, 175, .55);
      font-size: 1.1rem;
    }

    .badge {
      position: absolute;
      bottom: -6px; right: -8px;
      min-width: 28px;
      padding: 2px 7px;
      border-radius: 10px;
      font-size: .8rem;
      font-weight: 700;
      text-align: center;
      background: rgba(0, 0, 0, .92);
      box-shadow:
        0 0 0 1px rgba(255,255,255,.1) inset,
        0 2px 4px rgba(0,0,0,.6);
    }
    .badge--deck    { color: #fbbf24; border: 1px solid #fbbf24; }
    .badge--discard { color: #d1d5db; border: 1px solid #9ca3af; }

    .pile--clickable {
      cursor: pointer;
    }
    .pile--clickable:hover .card-slot {
      outline: 2px solid rgba(201, 162, 39, .55);
      outline-offset: 3px;
      border-radius: 8px;
      transition: outline-color 150ms ease;
    }

    /* Opponent: stack visually reads top-down (label below, badge above). */
    .dd--opponent .pile { flex-direction: column-reverse; }
    .dd--opponent .badge { bottom: auto; top: -6px; }

    @media (max-width: 640px) {
      .dd {
        gap: .12rem;
        padding: .12rem;
      }

      .pile {
        gap: .12rem;
      }

      .pile::after {
        display: none;
      }

      .pile__label {
        max-width: 3.6rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        font-size: .43rem;
        letter-spacing: .06em;
      }

      .dd:not(.dd--opponent) .pile__label {
        transform: none;
      }

      .card-back {
        border-width: 1px;
        border-radius: 6px;
      }

      .card-img,
      .card-empty {
        border-radius: 5px;
      }

      .badge {
        right: -6px;
        bottom: -5px;
        min-width: 22px;
        padding: 1px 5px;
        font-size: .62rem;
      }
    }
  `],
  host: { class: 'block' },
})
export class DeckDiscardComponent {
  private readonly translate = inject(TranslateService);
  readonly deckSize = input<number>(0);
  readonly discardClicked = output<void>();
  /** Card IDs in discard order; last item is the top card shown. */
  readonly discardPile = input<readonly string[]>([]);
  /** Backwards-compat: callers that only know the size. */
  readonly discardSize = input<number | null>(null);
  readonly side = input<'player' | 'opponent'>('player');
  /** Increment each time the deck is shuffled (mulligan/effect) — triggers shuffle animation. */
  readonly shuffleTrigger = input<number>(0);

  private readonly imgFailed = signal(false);
  readonly isShuffleAnimating = signal(false);

  readonly resolvedDiscardSize = computed(() =>
    this.discardSize() ?? this.discardPile().length
  );

  readonly topDiscardUrl = computed<string | null>(() => {
    if (this.imgFailed()) return null;
    const pile = this.discardPile();
    if (!pile?.length) return null;
    const topId = pile[pile.length - 1];
    return topId ? `/api/cards/${topId}/image/small` : null;
  });

  readonly deckLayers = computed(() => {
    const n = this.deckSize();
    if (n <= 0) return [];
    const layers =
      n > 45 ? 6 :
      n > 30 ? 5 :
      n > 18 ? 4 :
      n > 8  ? 3 :
      n > 1  ? 2 : 1;
    return Array.from({ length: layers }, (_, i) => i);
  });

  readonly topLayerIndex = computed(() => Math.max(0, this.deckLayers().length - 1));
  readonly deckFillRatio = computed(() => Math.max(0, Math.min(1, this.deckSize() / 60)));
  readonly deckLayerGapPx = computed(() => 1 + this.deckFillRatio() * 3.4);
  readonly deckSettleYPx = computed(() => (1 - this.deckFillRatio()) * 10);

  constructor() {
    effect(() => {
      if (this.shuffleTrigger() === 0) return;
      this.isShuffleAnimating.set(true);
      // Matches the 1200ms shuffle-riffle keyframe + a small tail so the
      // .card-back--shuffle class isn't removed mid-animation.
      setTimeout(() => this.isShuffleAnimating.set(false), 1250);
    });
  }

  onImgError(): void { this.imgFailed.set(true); }

  onDiscardClick(): void {
    if (this.resolvedDiscardSize() > 0) this.discardClicked.emit();
  }

  deckTooltip(): string {
    return this.side() === 'player'
      ? this.translate.instant('GAME.BOARD.DECK_TOOLTIP_PLAYER', { size: this.deckSize() })
      : this.translate.instant('GAME.BOARD.DECK_TOOLTIP_OPPONENT', { size: this.deckSize() });
  }

  discardTooltip(): string {
    return this.side() === 'player'
      ? this.translate.instant('GAME.BOARD.DISCARD_TOOLTIP_PLAYER', { size: this.resolvedDiscardSize() })
      : this.translate.instant('GAME.BOARD.DISCARD_TOOLTIP_OPPONENT', { size: this.resolvedDiscardSize() });
  }
}
