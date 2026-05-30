import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

@Component({
  selector: 'app-deck-discard',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="dd" [class.dd--opponent]="side() === 'opponent'">

      <!-- Discard pile (inside, closer to centre) -->
      <div class="pile pile--discard"
           [attr.aria-label]="'Discard: ' + resolvedDiscardSize() + ' cards'">
        <span class="pile__label">DISCARD</span>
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
           [attr.aria-label]="'Deck: ' + deckSize() + ' cards'">
        <span class="pile__label">DECK</span>
        <div class="card-slot">
          @if (deckSize() > 0) {
            @for (i of deckLayers(); track i) {
              <div class="card-back" [style.--i]="i"></div>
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
      gap: .6rem;
      padding: .25rem;
    }

    .pile {
      position: relative;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: .25rem;
    }

    .pile__label {
      font-size: .55rem;
      font-weight: 800;
      letter-spacing: .12em;
      color: rgba(229, 231, 235, .75);
      text-shadow: 0 1px 2px rgba(0,0,0,.8);
    }

    /* Card slot — portrait aspect ratio sized off available zone height. */
    .card-slot {
      position: relative;
      height: 78%;
      aspect-ratio: 2.5 / 3.5;
      min-height: 78px;
    }

    /* 3D stack: each layer offset by --i (px). */
    .card-back {
      position: absolute; inset: 0;
      border-radius: 6px;
      background:
        linear-gradient(135deg, #1e3a8a 0%, #1e1b4b 60%, #0f172a 100%);
      border: 1.5px solid #fbbf24;
      box-shadow:
        0 1px 0 rgba(255,255,255,.08) inset,
        0 2px 6px rgba(0,0,0,.55);
      transform: translate(calc(var(--i) * 1.5px), calc(var(--i) * -1.5px));
    }
    .card-back::after {
      content: '';
      position: absolute;
      inset: 18%;
      border-radius: 50%;
      background:
        radial-gradient(circle at 50% 35%, #ef4444 0 45%, #1f2937 46% 54%, #f3f4f6 55% 100%);
      opacity: .85;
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
      font-weight: 900;
      text-align: center;
      background: rgba(0, 0, 0, .92);
      box-shadow:
        0 0 0 1px rgba(255,255,255,.1) inset,
        0 2px 4px rgba(0,0,0,.6);
    }
    .badge--deck    { color: #fbbf24; border: 1px solid #fbbf24; }
    .badge--discard { color: #d1d5db; border: 1px solid #9ca3af; }

    /* Opponent: stack visually reads top-down (label below, badge above). */
    .dd--opponent .pile { flex-direction: column-reverse; }
    .dd--opponent .badge { bottom: auto; top: -6px; }
  `],
  host: { class: 'block' },
})
export class DeckDiscardComponent {
  readonly deckSize = input<number>(0);
  /** Card IDs in discard order; last item is the top card shown. */
  readonly discardPile = input<readonly string[]>([]);
  /** Backwards-compat: callers that only know the size. */
  readonly discardSize = input<number | null>(null);
  readonly side = input<'player' | 'opponent'>('player');

  private readonly imgFailed = signal(false);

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
    const layers = Math.min(n, 4);
    return Array.from({ length: layers }, (_, i) => i);
  });

  onImgError(): void { this.imgFailed.set(true); }
}
