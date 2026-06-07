import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  output,
  signal,
} from '@angular/core';

export interface BrowserCardPreview {
  cardId: string;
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
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="fixed inset-0 z-[200] flex items-center justify-center bg-black/70"
      (click)="onBackdrop($event)"
    >
      <div
        class="bg-[var(--bg-card,#1e2536)] border border-[var(--border-hover,#4a5568)] rounded-xl p-5 w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl text-[var(--text-primary,#e2e8f0)]"
        (click)="$event.stopPropagation()"
      >
        <header class="mb-3">
          <h2 class="text-lg font-bold">{{ config().title }}</h2>
          @if (config().subtitle; as sub) {
            <p class="text-xs text-[var(--text-secondary,#a0aec0)] mt-1">{{ sub }}</p>
          }
          <p class="text-xs mt-2">
            Selected
            <span [class.text-green-400]="selectedCount() === config().maxSelectable">
              {{ selectedCount() }}
            </span>
            / {{ config().maxSelectable }}
          </p>
        </header>

        <section class="flex-1 overflow-y-auto pr-1 -mr-1">
          @if (config().cards.length === 0) {
            <p class="text-sm italic text-[var(--text-secondary,#a0aec0)] py-8 text-center">
              No matching cards found.
            </p>
          }
          <div class="grid grid-cols-[repeat(auto-fill,minmax(105px,1fr))] gap-3">
            @for (card of config().cards; track card.cardId) {
              <button
                type="button"
                class="group relative rounded-lg overflow-hidden border-2 transition-transform"
                [class.border-green-400]="isSelected(card.cardId)"
                [class.border-transparent]="!isSelected(card.cardId) && card.eligible"
                [class.border-gray-700]="!card.eligible"
                [class.opacity-40]="!card.eligible"
                [class.cursor-not-allowed]="!card.eligible"
                [class.hover:scale-[1.04]]="card.eligible"
                [disabled]="!card.eligible"
                (click)="toggle(card)"
              >
                <img
                  [src]="card.imageUrl"
                  [alt]="card.name"
                  class="w-full h-auto block"
                  loading="lazy"
                  (error)="onImgError($event)"
                />
                @if (isSelected(card.cardId)) {
                  <span class="absolute top-1 right-1 inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-500 text-white text-xs font-bold">
                    ✓
                  </span>
                }
                <span class="absolute bottom-0 left-0 right-0 text-[10px] text-white bg-black/70 px-1 py-0.5 truncate">
                  {{ card.name }}
                </span>
              </button>
            }
          </div>
        </section>

        <footer class="flex items-center justify-end gap-2 pt-4 border-t border-white/10 mt-3">
          @if (config().allowSkip) {
            <button
              type="button"
              class="px-4 py-2 rounded-lg text-sm bg-white/5 hover:bg-white/10 transition-colors"
              (click)="onSkip()"
            >
              Skip
            </button>
          } @else {
            <button
              type="button"
              class="px-4 py-2 rounded-lg text-sm bg-white/5 hover:bg-white/10 transition-colors"
              (click)="onCancel()"
            >
              Cancel
            </button>
          }
          <button
            type="button"
            class="px-4 py-2 rounded-lg text-sm font-semibold bg-blue-500 hover:bg-blue-400 disabled:bg-gray-600 disabled:cursor-not-allowed text-white transition-colors"
            [disabled]="!canConfirm()"
            (click)="onConfirm()"
          >
            {{ config().confirmLabel }}
          </button>
        </footer>
      </div>
    </div>
  `,
})
export class DeckDiscardBrowserComponent {
  readonly config = input.required<DeckDiscardBrowserConfig>();
  readonly confirmed = output<string[]>();
  readonly cancelled = output<void>();

  private readonly selectedIds = signal<string[]>([]);
  readonly selectedCount = computed(() => this.selectedIds().length);

  readonly canConfirm = computed(() => {
    const cfg = this.config();
    const count = this.selectedCount();
    if (cfg.allowSkip) return true;
    return count > 0 && count <= cfg.maxSelectable;
  });

  isSelected(cardId: string): boolean {
    return this.selectedIds().includes(cardId);
  }

  toggle(card: BrowserCardPreview): void {
    if (!card.eligible) return;
    const current = this.selectedIds();
    if (current.includes(card.cardId)) {
      this.selectedIds.set(current.filter((id) => id !== card.cardId));
      return;
    }
    if (current.length >= this.config().maxSelectable) return;
    this.selectedIds.set([...current, card.cardId]);
  }

  onConfirm(): void {
    this.confirmed.emit([...this.selectedIds()]);
  }

  onSkip(): void {
    this.confirmed.emit([]);
  }

  onCancel(): void {
    this.cancelled.emit();
  }

  onBackdrop(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.onCancel();
  }

  onImgError(event: Event): void {
    (event.target as HTMLImageElement).style.visibility = 'hidden';
  }
}
