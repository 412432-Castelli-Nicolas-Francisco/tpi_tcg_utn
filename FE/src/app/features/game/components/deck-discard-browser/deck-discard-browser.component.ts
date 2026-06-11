import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { GameModalComponent } from '../game-modal/game-modal.component';

export interface BrowserCardPreview {
  cardId: string;
  /** Unique key within this browser session: `cardId:index`. Used for tracking/selection. */
  instanceKey: string;
  name: string;
  imageUrl: string;
  supertype: string;
  subtypes: string[];
  /** True when this card matches the card-specific filter (eligible to pick). */
  eligible: boolean;
}

export interface DeckDiscardBrowserConfig {
  title: string;
  subtitle?: string;
  cards: BrowserCardPreview[];
  /** 1 for most cards, 2 for Professor's Letter. */
  maxSelectable: number;
  confirmLabel: string;
  /** When true, the player can confirm with 0 selections (Skip). */
  allowSkip: boolean;
}

/**
 * Reusable modal that shows a subset of cards (deck slice / discard pile) and lets
 * the player pick up to {@link DeckDiscardBrowserConfig.maxSelectable} cards.
 *
 * Used by Evosoda / Great Ball / Professor's Letter / Max Revive.
 */
@Component({
  selector: 'app-deck-discard-browser',
  imports: [TranslatePipe, GameModalComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-game-modal
      titleId="deck-browser-title"
      descriptionId="deck-browser-description"
      size="wide"
      [dismissible]="true"
      [closeLabel]="'COMMON.CLOSE' | translate"
      (closed)="onCancel()"
    >
      <span game-modal-eyebrow class="game-modal-eyebrow">
        {{ 'GAME.MODAL.CARD_SELECTION' | translate }}
      </span>
      <h2 game-modal-title id="deck-browser-title" class="game-modal-title">{{ config().title }}</h2>
      @if (config().subtitle; as sub) {
        <p game-modal-description id="deck-browser-description" class="game-modal-description">{{ sub }}</p>
      }

      <div class="browser-toolbar">
        <span>{{ 'GAME.MODAL.SELECTED' | translate }}</span>
        <strong [class.browser-toolbar__ready]="selectedCount() === config().maxSelectable">
          {{ selectedCount() }}/{{ config().maxSelectable }}
        </strong>
      </div>

      <section class="browser-scroll">
        @if (config().cards.length === 0) {
          <p class="browser-empty">{{ 'GAME.MODAL.NO_MATCHING_CARDS' | translate }}</p>
        }
        <div class="browser-grid">
          @for (card of config().cards; track card.instanceKey) {
            <button
              type="button"
              class="browser-card"
              [class.browser-card--selected]="isSelected(card.instanceKey)"
              [class.browser-card--disabled]="!card.eligible"
              [disabled]="!card.eligible"
              [attr.aria-pressed]="isSelected(card.instanceKey)"
              (click)="toggle(card)"
            >
                <img
                  [src]="card.imageUrl"
                  [alt]="card.name"
                  loading="lazy"
                  (error)="onImgError($event)"
                />
                @if (isSelected(card.instanceKey)) {
                  <span class="browser-card__check" aria-hidden="true">
                    ✓
                  </span>
                }
                <span class="browser-card__name">
                  {{ card.name }}
                </span>
            </button>
          }
        </div>
      </section>

      <div game-modal-actions class="game-modal-actions">
        @if (config().allowSkip) {
          <button type="button" class="game-modal-button" (click)="onSkip()">
            {{ 'GAME.BOARD.SKIP' | translate }}
          </button>
        } @else {
          <button type="button" class="game-modal-button" (click)="onCancel()">
            {{ 'COMMON.CANCEL' | translate }}
          </button>
        }
        <button
          type="button"
          class="game-modal-button game-modal-button--primary"
          [disabled]="!canConfirm()"
          (click)="onConfirm()"
        >
          {{ config().confirmLabel }}
        </button>
      </div>
    </app-game-modal>
  `,
  styles: `
    .browser-toolbar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: .85rem;
      padding: .55rem .75rem;
      border: 1px solid rgba(255, 255, 255, .08);
      border-radius: .7rem;
      background: rgba(255, 255, 255, .025);
      color: var(--text-secondary);
      font-size: .72rem;
      font-weight: 400;
    }
    .browser-toolbar strong {
      color: #fcd34d;
      font-variant-numeric: tabular-nums;
    }
    .browser-toolbar__ready {
      color: #86efac !important;
    }
    .browser-scroll {
      max-height: 54dvh;
      overflow: auto;
      padding: .15rem;
      overscroll-behavior: contain;
    }
    .browser-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(7rem, 1fr));
      gap: .75rem;
    }
    .browser-card {
      position: relative;
      min-height: 10rem;
      padding: .35rem;
      overflow: hidden;
      border: 2px solid transparent;
      border-radius: .75rem;
      background: rgba(255, 255, 255, .035);
      color: #fff;
      cursor: pointer;
      transition: transform 150ms ease, border-color 150ms ease, background 150ms ease, opacity 150ms ease;
    }
    .browser-card:hover:not(:disabled) {
      transform: translateY(-3px);
      border-color: rgba(232, 197, 71, .42);
      background: rgba(201, 162, 39, .07);
    }
    .browser-card:focus-visible {
      outline: 3px solid rgba(251, 191, 36, .45);
      outline-offset: 2px;
    }
    .browser-card--selected {
      border-color: #e8c547;
      background: rgba(201, 162, 39, .12);
      box-shadow: 0 0 0 3px rgba(201, 162, 39, .13);
    }
    .browser-card--disabled {
      opacity: .35;
      cursor: not-allowed;
      filter: grayscale(.7);
    }
    .browser-card img {
      display: block;
      width: 100%;
      height: auto;
      border-radius: .45rem;
    }
    .browser-card__check {
      position: absolute;
      top: .55rem;
      right: .55rem;
      display: grid;
      place-items: center;
      width: 1.65rem;
      height: 1.65rem;
      border: 2px solid #fff8d6;
      border-radius: 50%;
      background: #b8860b;
      color: white;
      font-size: .72rem;
      font-weight: 600;
      box-shadow: 0 3px 10px rgba(0, 0, 0, .5);
    }
    .browser-card__name {
      display: block;
      margin-top: .4rem;
      overflow: hidden;
      color: #eeeaf2;
      font-size: .66rem;
      font-weight: 500;
      line-height: 1.25;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .browser-empty {
      margin: 0;
      padding: 3rem 1rem;
      color: var(--text-secondary);
      font-size: .82rem;
      text-align: center;
    }
    @media (max-width: 640px) {
      .browser-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
        gap: .5rem;
      }
      .browser-card {
        min-height: 0;
        padding: .25rem;
      }
    }
  `,
})
export class DeckDiscardBrowserComponent {
  readonly config = input.required<DeckDiscardBrowserConfig>();
  readonly confirmed = output<string[]>();
  readonly cancelled = output<void>();

  private readonly selectedKeys = signal<string[]>([]);
  readonly selectedCount = computed(() => this.selectedKeys().length);

  readonly canConfirm = computed(() => {
    const cfg = this.config();
    const count = this.selectedCount();
    if (cfg.allowSkip) return true;
    return count > 0 && count <= cfg.maxSelectable;
  });

  isSelected(instanceKey: string): boolean {
    return this.selectedKeys().includes(instanceKey);
  }

  toggle(card: BrowserCardPreview): void {
    if (!card.eligible) return;
    const current = this.selectedKeys();
    if (current.includes(card.instanceKey)) {
      this.selectedKeys.set(current.filter((k) => k !== card.instanceKey));
      return;
    }
    if (current.length >= this.config().maxSelectable) return;
    this.selectedKeys.set([...current, card.instanceKey]);
  }

  onConfirm(): void {
    // Emit cardIds (not instanceKeys) — BE needs card IDs, not positional keys.
    const cards = this.config().cards;
    const cardIds = this.selectedKeys().map(
      (key) => cards.find((c) => c.instanceKey === key)?.cardId ?? ''
    ).filter(Boolean);
    this.confirmed.emit(cardIds);
  }

  onSkip(): void {
    this.confirmed.emit([]);
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.visibility = 'hidden';
  }
}
