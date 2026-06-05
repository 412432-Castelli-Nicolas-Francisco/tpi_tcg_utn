import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DeckService } from '../../../shared/services/deck.service';
import { DeckDraftService } from '../../../shared/services/deck-draft.service';
import { DeckListItem } from '../../../shared/models/card.models';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-deck-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ConfirmModalComponent, TranslatePipe],
  templateUrl: './deck-list.component.html',
  styleUrl: './deck-list.component.css',
})
export class DeckListComponent implements OnInit {
  private readonly deckService = inject(DeckService);
  private readonly draftService = inject(DeckDraftService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly DECK_GRADIENTS = [
    'linear-gradient(135deg, #7c2d12, #c2410c)',
    'linear-gradient(135deg, #1e3a5f, #0369a1)',
    'linear-gradient(135deg, #14532d, #15803d)',
    'linear-gradient(135deg, #312e81, #6d28d9)',
    'linear-gradient(135deg, #78350f, #b45309)',
    'linear-gradient(135deg, #1c1917, #44403c)',
  ];

  getDeckBannerStyle(id: number): string {
    return `background: ${this.DECK_GRADIENTS[id % this.DECK_GRADIENTS.length]}`;
  }

  decks = signal<DeckListItem[]>([]);
  isLoading = signal(true);
  pendingDeleteDeck = signal<DeckListItem | null>(null);
  showDraftModal = signal(false);

  get draftModalConfig() {
    return {
      title: this.translate.instant('DECKS.DRAFT.TITLE'),
      message: this.translate.instant('DECKS.DRAFT.MESSAGE'),
      confirmLabel: this.translate.instant('DECKS.DRAFT.RESUME'),
      cancelLabel: this.translate.instant('DECKS.DRAFT.CREATE_NEW'),
    };
  }

  ngOnInit() {
    this.deckService.getMyDecks().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data: DeckListItem[]) => {
        this.decks.set([...data].sort((a, b) => (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0)));
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  onCreateDeck() {
    if (this.draftService.has()) {
      this.showDraftModal.set(true);
    } else {
      this.router.navigate(['/launcher/decks/builder']);
    }
  }

  onResumeDraft() {
    this.showDraftModal.set(false);
    this.router.navigate(['/launcher/decks/builder']);
  }

  onDiscardDraft() {
    this.draftService.clear();
    this.showDraftModal.set(false);
    this.router.navigate(['/launcher/decks/builder']);
  }

  onEditDeck(deck: DeckListItem) {
    if (deck.isStarter) return;
    this.router.navigate(['/launcher/decks/builder', deck.id]);
  }

  onViewDeck(deck: DeckListItem) {
    this.router.navigate(['/launcher/decks/builder', deck.id], { queryParams: { readonly: 'true' } });
  }

  onOpenDeck(deck: DeckListItem) {
    if (deck.isStarter) {
      this.onViewDeck(deck);
    } else {
      this.onEditDeck(deck);
    }
  }

  onToggleFavorite(deck: DeckListItem, event: Event) {
    event.stopPropagation();
    this.deckService.toggleFavorite(deck.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (newState: boolean) => {
        this.decks.update(all => {
          const updated = all.map(d => ({
            ...d,
            isFavorite: d.id === deck.id ? newState : false
          }));
          return [...updated].sort((a, b) => (b.isFavorite ? 1 : 0) - (a.isFavorite ? 1 : 0));
        });
      }
    });
  }

  onDeleteDeck(deck: DeckListItem) {
    if (deck.isStarter) return;
    this.pendingDeleteDeck.set(deck);
  }

  onConfirmDelete() {
    const deck = this.pendingDeleteDeck();
    if (!deck) return;
    this.pendingDeleteDeck.set(null);
    this.deckService.deleteDeck(deck.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.decks.set(this.decks().filter(d => d.id !== deck.id));
      }
    });
  }

  onCancelDelete() {
    this.pendingDeleteDeck.set(null);
  }
}
