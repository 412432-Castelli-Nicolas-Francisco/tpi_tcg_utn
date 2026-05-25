import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { CdkDrag, CdkDragDrop, CdkDragEnd, CdkDropList } from '@angular/cdk/drag-drop';
import { CardItemComponent } from '../../../../shared/components/card-item/card-item.component';
import { CardService } from '../../../../shared/services/card.service';
import { DeckService } from '../../../../shared/services/deck.service';
import { Card, DeckCardEntry } from '../../../../shared/models/card.models';

@Component({
  selector: 'app-deck-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CdkDropList, CdkDrag],
  templateUrl: './deck-builder.component.html',
  styleUrl: './deck-builder.component.css'
})
export class DeckBuilderComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly deckService = inject(DeckService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  // State
  deckId = signal<number | undefined>(undefined);
  deckName = signal('Untitled Deck');
  deckDescription = signal('');
  deckCards = signal<DeckCardEntry[]>([]);
  availableCards = signal<Card[]>([]);
  isLoadingCards = signal(true);
  isLoadingDeck = signal(false);
  saveError = signal<string | null>(null);
  saveStatus = signal<'idle' | 'saving' | 'saved' | 'error'>('idle');
  private autoSaveTimer?: ReturnType<typeof setTimeout>;

  // Shadow array for CDK drag-drop (deck pane only)
  deckDropData = signal<DeckCardEntry[]>([]);

  // Filters
  searchTerm = signal('');
  selectedType = signal<string>('ALL');
  selectedRarity = signal<string>('ALL');

  // Validation
  totalCards = computed(() =>
    this.deckCards().reduce((sum, dc) => sum + dc.quantity, 0)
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
    { label: 'Todos', value: 'ALL' },
    { label: 'Pokémon', value: 'Pokémon' },
    { label: 'Entrenador', value: 'Trainer' },
    { label: 'Energía', value: 'Energy' },
  ];

  constructor() {
    // Sync deckDropData with deckCards for CDK drag-drop
    effect(() => {
      this.deckDropData.set([...this.deckCards()]);
    });

    effect((onCleanup) => {
      const id = this.deckId();
      const name = this.deckName();
      const description = this.deckDescription();
      const cards = this.deckCards();

      if (!id) {
        this.saveStatus.set('idle');
        return;
      }

      this.saveStatus.set('idle');
      clearTimeout(this.autoSaveTimer);

      this.autoSaveTimer = setTimeout(() => {
        this.autoSave(id, name, description, cards);
      }, 1000);

      onCleanup(() => {
        clearTimeout(this.autoSaveTimer);
      });
    });
  }

  ngOnInit() {
    this.cardService.getAllCards().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cards => {
        this.availableCards.set(cards);
        this.isLoadingCards.set(false);
      },
      error: () => {
        this.isLoadingCards.set(false);
      }
    });

    const idParam = this.route.snapshot.params['id'];
    if (idParam) {
      const id = Number(idParam);
      this.deckId.set(id);
      this.loadDeck(id);
    }
  }

  private loadDeck(id: number) {
    this.isLoadingDeck.set(true);
    this.deckService.getDeckById(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: deck => {
        this.deckName.set(deck.name);
        this.deckDescription.set(deck.description);
        this.deckCards.set([...deck.cards]);
        this.isLoadingDeck.set(false);
      },
      error: () => {
        this.isLoadingDeck.set(false);
      }
    });
  }

  private autoSave(id: number, name: string, description: string, cards: DeckCardEntry[]) {
    this.saveStatus.set('saving');

    const payload = {
      name: name.trim(),
      description,
      cards: cards.map(dc => ({
        cardId: dc.card.id,
        quantity: dc.quantity
      }))
    };

    this.deckService.updateDeck(id, payload)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.saveStatus.set('saved'),
        error: () => this.saveStatus.set('error')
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
    this.addCard(card);
  }

  onDeckDrop(event: CdkDragDrop<DeckCardEntry[], Card[] | DeckCardEntry[], Card | DeckCardEntry>) {
    const data = event.item.data;

    if (this.isCard(data)) {
      this.addCard(data);
    }
    this.deckDropData.set([...this.deckCards()]);
  }

  onDeckRowDragEnd(event: CdkDragEnd, deckCard: DeckCardEntry) {
    const deckPane = document.querySelector('.deck-pane');
    if (!deckPane) return;

    const rect = deckPane.getBoundingClientRect();
    const { x, y } = event.dropPoint;

    if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) {
      this.onCardRemove(deckCard);
    }
    this.deckDropData.set([...this.deckCards()]);
  }

  private addCard(card: Card) {
    const current = this.deckCards();
    const existing = current.find(dc => dc.card.id === card.id);

    if (existing) {
      if (!this.isBasicEnergy(card) && existing.quantity >= 4) {
        return;
      }
      const updated = current.map(dc =>
        dc.card.id === card.id ? { ...dc, quantity: dc.quantity + 1 } : dc
      );
      this.deckCards.set(updated);
    } else {
      this.deckCards.set([...current, { card, quantity: 1 }]);
    }
  }

  onCardRemove(deckCard: DeckCardEntry) {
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
      next: () => this.router.navigate(['/launcher/decks']),
      error: () => this.saveError.set('Failed to save deck. Please try again.')
    });
  }

  onCancel() {
    if (confirm('¿Descartar cambios?')) {
      this.router.navigate(['/launcher/decks']);
    }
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

  private isCard(data: Card | DeckCardEntry | null | undefined): data is Card {
    return !!data && 'id' in data && !('quantity' in data);
  }
}
