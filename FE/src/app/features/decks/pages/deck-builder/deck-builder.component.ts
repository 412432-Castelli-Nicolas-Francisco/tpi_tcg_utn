import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import { CdkDragDrop, DragDropModule, moveItemInArray } from '@angular/cdk/drag-drop';
import { CardService } from '../../../../shared/services/card.service';
import { CollectionService } from '../../../../shared/services/collection.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { DeckDraftService } from '../../../../shared/services/deck-draft.service';
import { Card, DeckCardApiEntry, DeckCardEntry, SUPERTYPE_ORDER } from '../../../../shared/models/card.models';
import { ConfirmModalComponent } from '../../../../shared/components/confirm-modal/confirm-modal.component';

@Component({
  selector: 'app-deck-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DragDropModule, ConfirmModalComponent],
  templateUrl: './deck-builder.component.html',
  styleUrl: './deck-builder.component.css'
})
export class DeckBuilderComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly collectionService = inject(CollectionService);
  private readonly deckService = inject(DeckService);
  private readonly draftService = inject(DeckDraftService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // State
  deckId = signal<number | undefined>(undefined);
  deckName = signal('Untitled Deck');
  deckDescription = signal('');
  deckCards = signal<DeckCardEntry[]>([]);
  availableCards = signal<Card[]>([]);
  ownedQtyMap = signal<Map<string, number>>(new Map());
  isLoadingCards = signal(true);
  isLoadingDeck = signal(false);
  saveError = signal<string | null>(null);
  isReadOnly = signal(false);
  showCancelModal = signal(false);
  showIncompleteModal = signal(false);

  readonly cancelModalConfig = {
    title: 'Discard Changes',
    message: 'Are you sure you want to leave? Unsaved changes will be lost.',
    confirmLabel: 'Leave',
    cancelLabel: 'Keep Editing',
  } as const;

  readonly incompleteCancelModalConfig = {
    title: 'Incomplete Deck',
    confirmLabel: 'Keep Editing',
  } as const;

  // Filters
  searchTerm = signal('');
  selectedType = signal<string>('ALL');
  selectedRarity = signal<string>('ALL');

  // Validation
  totalCards = computed(() =>
    this.deckCards().reduce((sum, dc) => sum + dc.quantity, 0)
  );

  totalOwnedCards = computed(() =>
    [...this.ownedQtyMap().values()].reduce((sum, qty) => sum + qty, 0)
  );

  isValid = computed(() => {
    if (this.totalCards() !== 60) return false;
    if (!this.hasBasicPokemon()) return false;
    if (this.hasDuplicateViolations()) return false;
    if (!this.deckName().trim()) return false;
    return true;
  });

  validationStatus = computed<'valid' | 'warning' | 'error'>(() => {
    const total = this.totalCards();
    if (total === 60 && !this.hasDuplicateViolations() && this.hasBasicPokemon()) return 'valid';
    if (total >= 50 && total <= 70) return 'warning';
    return 'error';
  });

  validationMessage = computed(() => {
    if (!this.deckName().trim()) return 'Deck name is required';
    if (this.isValid()) return 'Valid deck';
    if (!this.hasBasicPokemon()) return 'Must contain at least 1 Basic Pokémon';
    if (this.hasDuplicateViolations()) return 'Some cards exceed 4 copies';
    if (this.totalCards() < 60) return `${60 - this.totalCards()} cards missing`;
    if (this.totalCards() > 60) return `${this.totalCards() - 60} cards over`;
    return 'Deck incomplete';
  });

  progressWidth = computed(() => Math.min((this.totalCards() / 60) * 100, 100));

  // Filters
  filteredCards = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const type = this.selectedType();
    const rarity = this.selectedRarity();

    return this.availableCards().filter(card => {
      if (term && !card.name.toLowerCase().includes(term)) return false;
      if (type !== 'ALL' && card.supertype !== type) return false;
      if (rarity !== 'ALL' && card.rarity !== rarity) return false;
      return true;
    });
  });

  // Grouping
  pokemonCards = computed(() =>
    this.deckCards().filter(dc => dc.card.supertype === 'Pokémon')
  );
  trainerCards = computed(() =>
    this.deckCards().filter(dc => dc.card.supertype === 'Trainer')
  );
  energyCards = computed(() =>
    this.deckCards().filter(dc => dc.card.supertype === 'Energy')
  );

  pokemonTotal = computed(() => this.pokemonCards().reduce((s, dc) => s + dc.quantity, 0));
  trainerTotal = computed(() => this.trainerCards().reduce((s, dc) => s + dc.quantity, 0));
  energyTotal  = computed(() => this.energyCards().reduce((s, dc) => s + dc.quantity, 0));

  readonly typeChips = [
    { label: 'All', value: 'ALL' },
    { label: 'Pokémon', value: 'Pokémon' },
    { label: 'Trainer', value: 'Trainer' },
    { label: 'Energy', value: 'Energy' },
  ];

  ngOnInit() {
    const readonly = this.route.snapshot.queryParams['readonly'] === 'true';
    this.isReadOnly.set(readonly);

    const idParam = this.route.snapshot.params['id'];
    if (idParam) {
      const id = Number(idParam);
      this.deckId.set(id);
      this.loadCardsAndDeck(id, readonly);
      return;
    }

    this.loadCollectionCards();
  }

  private loadCollectionCards() {
    this.isLoadingCards.set(true);

    this.collectionService.getMyCollection().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: items => {
        const map = new Map<string, number>();
        items.forEach(i => map.set(i.card.id, i.quantity));
        this.ownedQtyMap.set(map);
        this.availableCards.set(items.map(i => i.card));
        this.restoreDraftIfExists();
        this.isLoadingCards.set(false);
      },
      error: () => {
        this.restoreDraftIfExists();
        this.isLoadingCards.set(false);
      }
    });
  }

  private loadCardsAndDeck(id: number, readonly: boolean) {
    this.isLoadingCards.set(true);
    this.isLoadingDeck.set(true);

    forkJoin({
      cards: this.cardService.getAllCards(),
      deck: this.deckService.getDeckById(id)
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ cards, deck }) => {
        if (!readonly) {
          // Para edición: intentar cargar la colección para los límites de cantidad
          this.collectionService.getMyCollection().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
            next: items => {
              const map = new Map<string, number>();
              items.forEach(i => map.set(i.card.id, i.quantity));
              this.ownedQtyMap.set(map);
              // Pool = solo las cartas que tengo en la colección
              const collectionCards = items.map(i => i.card);
              this.availableCards.set(collectionCards.length > 0 ? collectionCards : cards);
            },
            error: () => this.availableCards.set(cards)
          });
        } else {
          this.availableCards.set(cards);
        }
        this.deckName.set(deck.name);
        this.deckDescription.set(deck.description ?? '');
        this.deckCards.set(this.hydrateDeckCards(deck.cards, cards));
        this.isLoadingCards.set(false);
        this.isLoadingDeck.set(false);
      },
      error: () => {
        this.isLoadingCards.set(false);
        this.isLoadingDeck.set(false);
      }
    });
  }

  private hydrateDeckCards(entries: DeckCardApiEntry[], cards: Card[]): DeckCardEntry[] {
    return entries.flatMap(entry => {
      const card = cards.find(item => item.id === entry.cardId);
      return card ? [{ card, quantity: entry.quantity }] : [];
    });
  }

  onSearchInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchTerm.set(value);
  }

  onTypeChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedType.set(value);
  }

  onRarityChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value;
    this.selectedRarity.set(value);
  }

  onNameInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.deckName.set(value);
  }

  onDescriptionInput(event: Event) {
    const value = (event.target as HTMLTextAreaElement).value;
    this.deckDescription.set(value);
  }

  onCardDropFromPool(card: Card) {
    if (this.isReadOnly()) return;
    this.addCard(card);
  }

  onDropInDeck(event: CdkDragDrop<DeckCardEntry[]>) {
    if (this.isReadOnly()) return;
    if (event.previousContainer.id === 'card-pool') {
      this.addCard(event.item.data as Card);
    } else if (event.previousContainer === event.container) {
      const arr = [...this.deckCards()];
      moveItemInArray(arr, event.previousIndex, event.currentIndex);
      arr.sort((a, b) =>
        SUPERTYPE_ORDER.indexOf(a.card.supertype) - SUPERTYPE_ORDER.indexOf(b.card.supertype)
      );
      this.deckCards.set(arr);
    }
  }

  onDropInPool(event: CdkDragDrop<Card[], DeckCardEntry[]>) {
    if (this.isReadOnly()) return;
    if (event.previousContainer.id === 'deck-all') {
      this.onCardRemove(event.item.data as DeckCardEntry);
    }
  }

  onCardPointerDown(event: PointerEvent): void {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const grid = el.closest<HTMLElement>('.builder-cards-grid');
    if (grid) {
      grid.style.setProperty('--drag-card-width', `${rect.width}px`);
      grid.style.setProperty('--drag-card-height', `${rect.height}px`);
    }
  }

  sectionLabel(supertype: string): string {
    const totals: Record<string, number> = {
      'Pokémon': this.pokemonTotal(),
      'Trainer': this.trainerTotal(),
      'Energy':  this.energyTotal(),
    };
    const names: Record<string, string> = {
      'Pokémon': 'Pokémon',
      'Trainer': 'Trainers',
      'Energy':  'Energy',
    };
    return `${names[supertype] ?? supertype} · ${totals[supertype] ?? 0}`;
  }

  private addCard(card: Card) {
    const current = this.deckCards();
    const existing = current.find(dc => dc.card.id === card.id);
    const currentQty = existing?.quantity ?? 0;

    const owned = this.ownedQtyMap().get(card.id) ?? 0;
    if (currentQty >= owned) return;

    if (existing) {
      if (!this.isBasicEnergy(card) && existing.quantity >= 4) {
        return;
      }
      const updated = current.map(dc =>
        dc.card.id === card.id ? { ...dc, quantity: dc.quantity + 1 } : dc
      );
      this.deckCards.set(updated);
    } else {
      const next = [...current, { card, quantity: 1 }];
      next.sort((a, b) =>
        SUPERTYPE_ORDER.indexOf(a.card.supertype) - SUPERTYPE_ORDER.indexOf(b.card.supertype)
      );
      this.deckCards.set(next);
    }
  }

  onCardRemove(deckCard: DeckCardEntry) {
    if (this.isReadOnly()) return;
    const current = this.deckCards();
    if (deckCard.quantity > 1) {
      const updated = current.map(dc =>
        dc.card.id === deckCard.card.id ? { ...dc, quantity: dc.quantity - 1 } : dc
      );
      this.deckCards.set(updated);
    } else {
      this.deckCards.set(current.filter(dc => dc.card.id !== deckCard.card.id));
    }
  }

  getOwnedQty(cardId: string): number {
    return this.ownedQtyMap().get(cardId) ?? 0;
  }

  getAvailableToAdd(cardId: string): number {
    const owned = this.getOwnedQty(cardId);
    const inDeck = this.getCardQtyInDeck(cardId);
    return Math.max(0, owned - inDeck);
  }

  onSaveDeck() {
    if (!this.isValid()) return;
    this.saveError.set(null);

    const payload = {
      name: this.deckName().trim(),
      description: this.deckDescription(),
      cards: this.deckCards().map(dc => ({
        cardId: dc.card.id,
        quantity: dc.quantity
      }))
    };

    const id = this.deckId();
    const observable = id
      ? this.deckService.updateDeck(id, payload)
      : this.deckService.createDeck(payload);

    observable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.draftService.clear();
        this.router.navigate(['/launcher/decks']);
      },
      error: () => this.saveError.set('Failed to save deck. Please try again.')
    });
  }

  onCancel() {
    if (this.isReadOnly()) {
      this.router.navigate(['/launcher/decks']);
      return;
    }
    if (this.deckId() && !this.isValid()) {
      this.showIncompleteModal.set(true);
      return;
    }
    this.showCancelModal.set(true);
  }

  onDismissIncompleteModal() {
    this.showIncompleteModal.set(false);
  }

  private restoreDraftIfExists(): void {
    const draft = this.draftService.load();
    if (draft) {
      this.deckName.set(draft.name);
      this.deckDescription.set(draft.description);
      this.deckCards.set(draft.cards);
    }
  }

  onConfirmCancel() {
    this.showCancelModal.set(false);
    if (this.deckId() === undefined && this.deckCards().length > 0) {
      this.draftService.save(this.deckName(), this.deckDescription(), this.deckCards());
    }
    this.router.navigate(['/launcher/decks']);
  }

  onDismissCancel() {
    this.showCancelModal.set(false);
  }

  getCardQtyInDeck(cardId: string): number {
    return this.deckCards().find(dc => dc.card.id === cardId)?.quantity ?? 0;
  }

  private hasBasicPokemon(): boolean {
    return this.deckCards().some(dc =>
      dc.card.supertype === 'Pokémon' && dc.card.subtypes.includes('Basic')
    );
  }

  private hasDuplicateViolations(): boolean {
    return this.deckCards().some(dc => {
      if (this.isBasicEnergy(dc.card)) return false;
      return dc.quantity > 4;
    });
  }

  private isBasicEnergy(card: Card): boolean {
    return card.supertype === 'Energy' && card.subtypes.includes('Basic');
  }

  private isAceSpec(card: Card): boolean {
    return card.subtypes.includes('ACE SPEC');
  }

  onAutoFill() {
    if (this.isReadOnly()) return;

    const current = [...this.deckCards()];
    const inDeckMap = new Map<string, DeckCardEntry>(current.map(dc => [dc.card.id, { ...dc }]));

    let total = current.reduce((sum, dc) => sum + dc.quantity, 0);
    let aceSpecCount = current
      .filter(dc => this.isAceSpec(dc.card))
      .reduce((sum, dc) => sum + dc.quantity, 0);

    for (const card of this.availableCards()) {
      if (total >= 60) break;

      const owned = this.ownedQtyMap().get(card.id) ?? 0;
      const alreadyInDeck = inDeckMap.get(card.id)?.quantity ?? 0;

      let maxAdd: number;
      if (this.isBasicEnergy(card)) {
        maxAdd = owned - alreadyInDeck;
      } else if (this.isAceSpec(card)) {
        maxAdd = (aceSpecCount < 1 ? 1 : 0) - alreadyInDeck;
      } else {
        maxAdd = Math.min(4, owned) - alreadyInDeck;
      }

      const toAdd = Math.min(maxAdd, 60 - total);
      if (toAdd <= 0) continue;

      if (inDeckMap.has(card.id)) {
        inDeckMap.get(card.id)!.quantity += toAdd;
      } else {
        inDeckMap.set(card.id, { card, quantity: toAdd });
      }

      if (this.isAceSpec(card)) aceSpecCount += toAdd;
      total += toAdd;
    }

    const result = [...inDeckMap.values()];
    result.sort((a, b) =>
      SUPERTYPE_ORDER.indexOf(a.card.supertype) - SUPERTYPE_ORDER.indexOf(b.card.supertype)
    );
    this.deckCards.set(result);
  }
}
