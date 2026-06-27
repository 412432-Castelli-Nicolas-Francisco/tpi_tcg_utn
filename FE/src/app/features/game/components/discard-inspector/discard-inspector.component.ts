import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { GameModalComponent } from '../game-modal/game-modal.component';

@Component({
  selector: 'app-discard-inspector',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GameModalComponent, TranslatePipe],
  template: `
    <app-game-modal
      titleId="discard-inspector-title"
      descriptionId="discard-inspector-desc"
      size="wide"
      [dismissible]="true"
      [closeLabel]="'COMMON.CLOSE' | translate"
      (closed)="closed.emit()"
    >
      <span game-modal-eyebrow class="inspector-eyebrow">
        {{ 'GAME.BOARD.DISCARD_PILE' | translate }}
      </span>
      <h2 game-modal-title id="discard-inspector-title" class="inspector-title">
        {{ titleKey() | translate }}
      </h2>
      <p game-modal-description id="discard-inspector-desc" class="inspector-subtitle">
        {{ 'GAME.BOARD.INSPECT_DISCARD_SUBTITLE' | translate: { count: pile().length } }}
      </p>

      @if (reversedPile().length === 0) {
        <p class="inspector-empty">{{ 'GAME.BOARD.INSPECT_DISCARD_EMPTY' | translate }}</p>
      } @else {
        <div class="inspector-grid">
          @for (cardId of reversedPile(); track cardId + $index) {
            <button
              type="button"
              class="inspector-card"
              [attr.aria-label]="cardId"
              (click)="zoomRequested.emit(cardId)"
            >
              <img
                class="inspector-card__img"
                [src]="'/api/cards/' + cardId + '/image/small'"
                alt=""
                draggable="false"
                (error)="onImgError($event)"
              />
            </button>
          }
        </div>
      }
    </app-game-modal>
  `,
  styles: [`
    .inspector-eyebrow {
      display: block;
      font-size: .65rem;
      font-weight: 700;
      letter-spacing: .14em;
      text-transform: uppercase;
      color: var(--gold, #c9a227);
      margin-bottom: .3rem;
    }

    .inspector-title {
      margin: 0 0 .15rem;
      font-size: 1.1rem;
      font-weight: 700;
      color: var(--text-primary, #f8fafc);
    }

    .inspector-subtitle {
      margin: 0;
      font-size: .75rem;
      color: var(--text-secondary, #94a3b8);
    }

    .inspector-empty {
      text-align: center;
      padding: 2rem 0;
      color: var(--text-secondary, #94a3b8);
      font-size: .9rem;
    }

    .inspector-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(72px, 1fr));
      gap: .6rem;
      padding: 1rem 0 .25rem;
    }

    .inspector-card {
      position: relative;
      aspect-ratio: 2.5 / 3.5;
      padding: 0;
      border: 2px solid rgba(201, 162, 39, .18);
      border-radius: 8px;
      background: rgba(0, 0, 0, .35);
      cursor: pointer;
      overflow: hidden;
      transition: transform 150ms ease, border-color 150ms ease, box-shadow 150ms ease;
    }

    .inspector-card:hover {
      transform: scale(1.08);
      border-color: rgba(201, 162, 39, .7);
      box-shadow: 0 0 12px rgba(201, 162, 39, .3);
      z-index: 1;
    }

    .inspector-card:focus-visible {
      outline: 3px solid rgba(251, 191, 36, .55);
      outline-offset: 2px;
    }

    .inspector-card__img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      border-radius: 6px;
      display: block;
    }

    @media (max-width: 640px) {
      .inspector-grid {
        grid-template-columns: repeat(auto-fill, minmax(60px, 1fr));
        gap: .4rem;
      }
    }
  `],
})
export class DiscardInspectorComponent {
  readonly pile = input.required<readonly string[]>();
  readonly side = input.required<'player' | 'opponent'>();

  readonly closed = output<void>();
  readonly zoomRequested = output<string>();

  readonly reversedPile = computed(() => [...this.pile()].reverse());

  readonly titleKey = computed(() =>
    this.side() === 'player'
      ? 'GAME.BOARD.INSPECT_DISCARD_PLAYER_TITLE'
      : 'GAME.BOARD.INSPECT_DISCARD_OPPONENT_TITLE'
  );

  onImgError(event: Event): void {
    const img = event.target as HTMLImageElement;
    img.src = '/card-back.png';
  }
}
