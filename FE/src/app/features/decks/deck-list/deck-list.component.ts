import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { NgOptimizedImage } from '@angular/common';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { DeckService } from '../../../shared/services/deck.service';
import { DeckDraftService } from '../../../shared/services/deck-draft.service';
import { AudioService } from '../../../shared/services/audio.service';
import { DeckListItem } from '../../../shared/models/card.models';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { getDeckImage, getStarterDeckType, StarterDeckType } from '../../../shared/utils/deck-image.util';

@Component({
  selector: 'app-deck-list',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgOptimizedImage, ConfirmModalComponent, LoadingSpinnerComponent, TranslatePipe],
  templateUrl: './deck-list.component.html',
  styleUrl: './deck-list.component.css',
})
export class DeckListComponent implements OnInit {
  private readonly deckService = inject(DeckService);
  private readonly draftService = inject(DeckDraftService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly audioService = inject(AudioService);

  decks = signal<DeckListItem[]>([]);
  isLoading = signal(true);
  pendingDeleteDeck = signal<DeckListItem | null>(null);
  showDraftModal = signal(false);
  activeFilter = signal<'all' | 'favorite' | 'starter' | 'custom'>('all');
  searchTerm = signal('');

  readonly validDeckCount = computed(() => this.decks().filter((deck) => deck.isValid).length);
  readonly starterDeckCount = computed(() => this.decks().filter((deck) => deck.isStarter).length);
  readonly customDeckCount = computed(() => this.decks().filter((deck) => !deck.isStarter).length);
  readonly favoriteDeckCount = computed(() => this.decks().filter((deck) => deck.isFavorite).length);

  readonly filteredDecks = computed(() => {
    const f = this.activeFilter();
    const term = this.searchTerm().toLowerCase().trim();
    return this.decks().filter(d => {
      if (f === 'favorite' && !d.isFavorite) return false;
      if (f === 'starter' && !d.isStarter) return false;
      if (f === 'custom' && d.isStarter) return false;
      if (term && !d.name.toLowerCase().includes(term)) return false;
      return true;
    });
  });

  setFilter(value: 'all' | 'favorite' | 'starter' | 'custom') {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.activeFilter.set(value);
  }

  onSearchInput(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
  }

  get draftModalConfig() {
    return {
      title: this.translate.instant('DECKS.DRAFT.TITLE'),
      message: this.translate.instant('DECKS.DRAFT.MESSAGE'),
      confirmLabel: this.translate.instant('DECKS.DRAFT.RESUME'),
      cancelLabel: this.translate.instant('DECKS.DRAFT.CREATE_NEW'),
    };
  }

  get deleteModalConfig() {
    return {
      title: this.translate.instant('DECKS.DELETE.TITLE'),
      message: this.translate.instant('DECKS.DELETE.MESSAGE', { name: this.pendingDeleteDeck()?.name }),
      confirmLabel: this.translate.instant('COMMON.DELETE'),
      cancelLabel: this.translate.instant('COMMON.CANCEL'),
    };
  }

  getDeckStatusKey(deck: DeckListItem): string {
    if (deck.isValid) return 'DECKS.STATUS.READY';
    return deck.cardCount === 60 ? 'DECKS.STATUS.INVALID' : 'DECKS.STATUS.INCOMPLETE';
  }

  getDeckIssue(deck: DeckListItem): string {
    const error = deck.errors?.[0] ?? '';

    if (error.startsWith('DECK_SIZE_INVALID')) {
      return this.translate.instant('DECKS.VALIDATION.SIZE');
    }
    if (error.startsWith('NO_BASIC_POKEMON')) {
      return this.translate.instant('DECKS.VALIDATION.NO_BASIC');
    }
    if (error.startsWith('TOO_MANY_COPIES')) {
      const cardName = error.match(/card "(.+?)"/)?.[1];
      return this.translate.instant('DECKS.VALIDATION.COPIES', {
        name: cardName ?? this.translate.instant('DECKS.VALIDATION.UNKNOWN_CARD'),
      });
    }
    if (error.startsWith('TOO_MANY_ACE_SPEC')) {
      return this.translate.instant('DECKS.VALIDATION.ACE_SPEC');
    }
    if (error.startsWith('TOO_MANY_SPECIAL_ENERGIES')) {
      return this.translate.instant('DECKS.VALIDATION.SPECIAL_ENERGY');
    }

    return this.translate.instant('DECKS.VALIDATION.GENERIC');
  }

  getStarterDeckType(deck: DeckListItem): StarterDeckType | null {
    return getStarterDeckType(deck);
  }

  getDeckImage(deck: DeckListItem): string {
    return getDeckImage(deck);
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
    this.audioService.playSfx('/audio/button-click.m4a');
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
    this.audioService.playSfx('/audio/button-click.m4a');
    this.router.navigate(['/launcher/decks/builder', deck.id]);
  }

  onViewDeck(deck: DeckListItem) {
    this.audioService.playSfx('/audio/button-click.m4a');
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
    this.audioService.playSfx('/audio/fav_deck.mp3');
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
    this.audioService.playSfx('/audio/button-click.m4a');
    this.pendingDeleteDeck.set(deck);
  }

  onConfirmDelete() {
    const deck = this.pendingDeleteDeck();
    if (!deck) return;
    this.audioService.playSfx('/audio/prize-taken.m4a');
    this.pendingDeleteDeck.set(null);
    this.deckService.deleteDeck(deck.id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.decks.set(this.decks().filter(d => d.id !== deck.id));
      }
    });
  }

  onCancelDelete() {
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.pendingDeleteDeck.set(null);
  }
}
