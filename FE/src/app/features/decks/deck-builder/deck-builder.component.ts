import {
  OnDestroy,
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  QueryList,
  signal,
  ViewChildren,
} from '@angular/core';
import { Point } from '@angular/cdk/drag-drop';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, Subject } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { CdkDragDrop, DragDropModule } from '@angular/cdk/drag-drop';
import { NgIconComponent } from '@ng-icons/core';
import { AnimationService } from '../../../core/services/animation.service';
import { CardService } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { DeckService } from '../../../shared/services/deck.service';
import { DeckDraftService } from '../../../shared/services/deck-draft.service';
import { AudioService } from '../../../shared/services/audio.service';
import { RarityService } from '../../shop/services/rarity.service';
import { Card, DeckCardApiEntry, DeckCardEntry, ENERGY_TYPES, SUPERTYPE_ORDER, isPokemonSupertype } from '../../../shared/models/card.models';
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { ConfirmModalComponent } from '../../../shared/components/confirm-modal/confirm-modal.component';
import { CardDetailComponent } from '../../pokedex/cards/card-detail/card-detail.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-deck-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    DragDropModule,
    CardItemComponent,
    CardDetailComponent,
    ConfirmModalComponent,
    TranslatePipe,
    NgIconComponent,
    LoadingSpinnerComponent,
  ],
  templateUrl: './deck-builder.component.html',
  styleUrl: './deck-builder.component.css'
})
export class DeckBuilderComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly timeoutSet = new Set<any>();

  private readonly cardService = inject(CardService);
  private readonly collectionService = inject(CollectionService);
  private readonly deckService = inject(DeckService);
  private readonly draftService = inject(DeckDraftService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly audioService = inject(AudioService);
  private readonly rarityService = inject(RarityService);
  private readonly animationService = inject(AnimationService);
  private readonly elementRef = inject<ElementRef<HTMLElement>>(ElementRef);

  @ViewChildren('deckGridCard') deckGridCards!: QueryList<ElementRef<HTMLElement>>;
  private previousDeckCardIds = new Set<string>();
  private deckLoaded = false;

  isDragOverDeck = signal(false);
  isDragOverPool = signal(false);

  // State
  deckId = signal<number | undefined>(undefined);
  deckName = signal(this.translate.instant('DECKS.BUILDER.UNTITLED'));
  deckDescription = signal('');
  deckCards = signal<DeckCardEntry[]>([]);
  availableCards = signal<Card[]>([]);
  ownedQtyMap = signal<Map<string, number>>(new Map());
  isLoadingCards = signal(true);
  isLoadingDeck = signal(false);
  isSaving = signal(false);
  loadError = signal<string | null>(null);
  saveError = signal<string | null>(null);
  isReadOnly = signal(false);
  showCancelModal = signal(false);
  showIncompleteModal = signal(false);
  deckPaneCollapsed = signal(false);

  get cancelModalConfig() {
    return {
      title: this.translate.instant('DECKS.BUILDER.MODAL_DISCARD.TITLE'),
      message: this.translate.instant('DECKS.BUILDER.MODAL_DISCARD.MESSAGE'),
      confirmLabel: this.translate.instant('COMMON.LEAVE'),
      cancelLabel: this.translate.instant('COMMON.KEEP_EDITING'),
    };
  }

  get incompleteCancelModalConfig() {
    return {
      title: this.translate.instant('DECKS.BUILDER.MODAL_INCOMPLETE.TITLE'),
      confirmLabel: this.translate.instant('COMMON.KEEP_EDITING'),
    };
  }

  // Filters
  searchTerm = signal('');
  private readonly searchTermDebounce$ = new Subject<string>();

  // Unified filter for both panes (null = show all)
  activeFilterType = signal<'Pokémon' | 'Pokemon' | 'Trainer' | 'Energy' | null>(null);

  activeEnergyType = signal<string | null>(null);
  readonly energyTypes = ENERGY_TYPES;

  get unifiedFilterChips() {
    const type = this.activeFilterType();
    return [
      { label: this.translate.instant('POKEDEX.FILTER.POKEMON'), value: 'Pokémon' as const, active: type !== null && isPokemonSupertype(type) },
      { label: this.translate.instant('POKEDEX.FILTER.TRAINER'), value: 'Trainer' as const, active: type === 'Trainer' },
      { label: this.translate.instant('POKEDEX.FILTER.ENERGY'), value: 'Energy' as const, active: type === 'Energy' },
    ];
  }

  filteredDeckCards = computed(() => {
    const type = this.activeFilterType();
    if (!type) return this.deckCards();
    if (isPokemonSupertype(type)) return this.deckCards().filter(dc => isPokemonSupertype(dc.card.supertype));
    return this.deckCards().filter(dc => dc.card.supertype === type);
  });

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
    if (!this.deckName().trim()) return this.translate.instant('DECKS.BUILDER.ERROR_NAME_REQUIRED');
    if (this.isValid()) return this.translate.instant('DECKS.BUILDER.VALID');
    if (!this.hasBasicPokemon()) return this.translate.instant('DECKS.BUILDER.ERROR_NO_BASIC');
    if (this.hasDuplicateViolations()) return this.translate.instant('DECKS.BUILDER.ERROR_DUPLICATES');
    if (this.totalCards() < 60) return this.translate.instant('DECKS.BUILDER.ERROR_MISSING', { count: 60 - this.totalCards() });
    if (this.totalCards() > 60) return this.translate.instant('DECKS.BUILDER.ERROR_OVER', { count: this.totalCards() - 60 });
    return this.translate.instant('DECKS.BUILDER.INCOMPLETE');
  });

  progressWidth = computed(() => Math.min((this.totalCards() / 60) * 100, 100));

  validationChecks = computed<{ key: string; passed: boolean; current?: string }[]>(() => [
    {
      key: 'DECKS.BUILDER.CHECK_NAME',
      passed: this.deckName().trim().length > 0,
    },
    {
      key: 'DECKS.BUILDER.CHECK_COUNT',
      passed: this.totalCards() === 60,
      current: `${this.totalCards()}/60`,
    },
    {
      key: 'DECKS.BUILDER.CHECK_BASIC',
      passed: this.hasBasicPokemon(),
    },
    {
      key: 'DECKS.BUILDER.CHECK_DUPLICATES',
      passed: !this.hasDuplicateViolations(),
    },
  ]);

  // Filters
  filteredCards = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const type = this.activeFilterType();
    const energyType = this.activeEnergyType();

    return this.availableCards().filter(card => {
      if (term && !card.name.toLowerCase().includes(term)) return false;
      if (type) {
        if (isPokemonSupertype(type)) {
          if (!isPokemonSupertype(card.supertype)) return false;
        } else if (card.supertype !== type) {
          return false;
        }
      }
      if (energyType) {
        if (card.types?.includes(energyType)) return true;
        if (card.energyProfile?.provides?.includes(energyType)) return true;
        if (card.supertype === 'Energy') {
          return card.name.startsWith(energyType + ' ') || card.name === energyType;
        }
        return false;
      }
      return true;
    });
  });

  // O(1) availability lookups: derived once per deck/collection change instead
  // of scanning deckCards() on every template binding for every pool card.
  private readonly availableToAddMap = computed(() => {
    const owned = this.ownedQtyMap();
    const inDeck = new Map<string, number>();
    for (const dc of this.deckCards()) inDeck.set(dc.card.id, dc.quantity);
    const map = new Map<string, number>();
    for (const [id, qty] of owned) {
      map.set(id, Math.max(0, qty - (inDeck.get(id) ?? 0)));
    }
    return map;
  });

  // Bumped on language change so the pool view model re-translates its labels.
  private readonly langTick = signal(0);

  // Per-card view model for the pool. Binding to these precomputed properties
  // keeps getAvailableToAdd()/translated*() out of the template, so they don't
  // re-run for every card on every change-detection pass — notably during a
  // drag, where zone.js runs CD on each coalesced pointermove frame. Recomputes
  // only when the filter, the deck/collection contents, or the language change.
  poolCards = computed(() => {
    const avail = this.availableToAddMap();
    this.langTick();
    return this.filteredCards().map(card => {
      const available = avail.get(card.id) ?? 0;
      return {
        card,
        available,
        exhausted: available === 0,
        supertypeLabel: this.translatedSupertype(card.supertype),
        rarityLabel: card.rarity ? this.translatedRarity(card.rarity) : '',
        typeLabels: (card.types ?? []).map(type => ({ type, label: this.translatedType(type) })),
      };
    });
  });

  // Grouping
  pokemonCards = computed(() =>
    this.deckCards().filter(dc => isPokemonSupertype(dc.card.supertype))
  );
  trainerCards = computed(() =>
    this.deckCards().filter(dc => dc.card.supertype === 'Trainer')
  );
  energyCards = computed(() =>
    this.deckCards().filter(dc => dc.card.supertype === 'Energy')
  );

  // ── Viewer (read-only) state ──
  viewerSearchTerm = signal('');
  viewerActiveFilter = signal<'all' | 'pokemon' | 'trainer' | 'energy'>('all');
  selectedViewerCard = signal<DeckCardEntry | null>(null);

  pokemonCount = computed(() =>
    this.pokemonCards().reduce((s, dc) => s + dc.quantity, 0)
  );
  trainerCount = computed(() =>
    this.trainerCards().reduce((s, dc) => s + dc.quantity, 0)
  );
  energyCount = computed(() =>
    this.energyCards().reduce((s, dc) => s + dc.quantity, 0)
  );

  pokemonTypeDots = computed(() => {
    const types = new Set<string>();
    this.pokemonCards().forEach(dc => (dc.card.types ?? []).forEach(t => types.add(t)));
    return [...types].slice(0, 5);
  });

  viewerFilteredPokemon = computed(() => this.applyViewerFilter(this.pokemonCards()));
  viewerFilteredTrainer = computed(() => this.applyViewerFilter(this.trainerCards()));
  viewerFilteredEnergy = computed(() => this.applyViewerFilter(this.energyCards()));

  private applyViewerFilter(list: DeckCardEntry[]): DeckCardEntry[] {
    const term = this.viewerSearchTerm().toLowerCase().trim();
    if (!term) return list;
    return list.filter(dc => dc.card.name.toLowerCase().includes(term));
  }

  viewerShowSection(section: 'pokemon' | 'trainer' | 'energy'): boolean {
    const f = this.viewerActiveFilter();
    return f === 'all' || f === section;
  }

  onViewerSearchInput(event: Event) {
    this.viewerSearchTerm.set((event.target as HTMLInputElement).value);
  }

  onViewerFilterClick(value: 'all' | 'pokemon' | 'trainer' | 'energy') {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.viewerActiveFilter.set(value);
  }

  openViewerCardDetail(deckCard: DeckCardEntry) {
    this.selectedViewerCard.set(deckCard);
  }

  closeViewerCardDetail() {
    this.selectedViewerCard.set(null);
  }

  ngAfterViewInit() {
    this.deckGridCards.changes.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => this.animateNewDeckCards());
  }

  private animateNewDeckCards(): void {
    const allCurrentIds = new Set(this.deckCards().map(dc => dc.card.id));

    if (!this.deckLoaded) {
      if (!this.isLoadingDeck() && !this.isLoadingCards()) {
        this.previousDeckCardIds = allCurrentIds;
        this.deckLoaded = true;
      }
      return;
    }

    const newIds = [...allCurrentIds].filter(id => !this.previousDeckCardIds.has(id));
    if (newIds.length > 0) {
      this.deckGridCards.forEach(ref => {
        const cardId = ref.nativeElement.dataset['cardId'];
        if (cardId && newIds.includes(cardId)) {
          this.animationService.fromTo(
            ref.nativeElement,
            { scale: 0.6, opacity: 0, y: -10 },
            { scale: 1, opacity: 1, y: 0, duration: 0.3, ease: 'back.out(1.4)', clearProps: 'transform,opacity' }
          );
        }
      });
    }

    this.previousDeckCardIds = allCurrentIds;
  }

  private getDeckCardElement(cardId: string): HTMLElement | null {
    return this.deckGridCards.find(ref => ref.nativeElement.dataset['cardId'] === cardId)?.nativeElement ?? null;
  }

  private animateQuantityBadge(cardId: string): void {
    const handle = setTimeout(() => {
      this.timeoutSet.delete(handle);
      const badge = this.getDeckCardElement(cardId)?.querySelector<HTMLElement>('.deck-grid-qty');
      if (!badge) return;
      this.animationService.fromTo(badge,
        { scale: 1.5 },
        { scale: 1, duration: 0.25, ease: 'back.out(2)' }
      );
    }, 0);
    this.timeoutSet.add(handle);
  }

  private animatePoolBadge(cardId: string): void {
    const handle = setTimeout(() => {
      this.timeoutSet.delete(handle);
      const badge = this.elementRef.nativeElement
        .querySelector<HTMLElement>(`[data-pool-id="${cardId}"] .builder-card-count`);
      if (!badge) return;
      this.animationService.fromTo(badge,
        { scale: 1.5 },
        { scale: 1, duration: 0.25, ease: 'back.out(2)' }
      );
    }, 0);
    this.timeoutSet.add(handle);
  }

  ngOnDestroy() {
    this.timeoutSet.forEach(clearTimeout);
    this.timeoutSet.clear();
  }

  ngOnInit() {
    this.searchTermDebounce$.pipe(
      debounceTime(200),
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(term => this.searchTerm.set(term));

    this.translate.onLangChange.pipe(
      takeUntilDestroyed(this.destroyRef)
    ).subscribe(() => {
      this.supertypeLabelCache.clear();
      this.rarityLabelCache.clear();
      this.typeLabelCache.clear();
      this.langTick.update(n => n + 1);
    });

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

    const onError = (err: unknown) => {
      console.error('[DeckBuilder] loadCardsAndDeck failed:', err);
      this.loadError.set(typeof err === 'string' ? err : (err as Error)?.message ?? 'Error al cargar el mazo');
      this.isLoadingCards.set(false);
      this.isLoadingDeck.set(false);
    };

    if (readonly) {
      forkJoin({
        cards: this.cardService.getAllCardsSummary(),
        deck: this.deckService.getDeckById(id)
      }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: ({ cards, deck }) => {
          this.availableCards.set(cards);
          this.deckName.set(deck.name);
          this.deckDescription.set(deck.description ?? '');
          this.deckCards.set(this.hydrateDeckCards(deck.cards, cards));
          this.isLoadingCards.set(false);
          this.isLoadingDeck.set(false);
        },
        error: onError
      });
    } else {
      forkJoin({
        cards: this.cardService.getAllCardsSummary(),
        deck: this.deckService.getDeckById(id),
        collection: this.collectionService.getMyCollection()
      }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: ({ cards, deck, collection }) => {
          const map = new Map<string, number>();
          collection.forEach(i => map.set(i.card.id, i.quantity));
          this.ownedQtyMap.set(map);
          const collectionCards = collection.map(i => i.card);
          this.availableCards.set(collectionCards.length > 0 ? collectionCards : cards);
          this.deckName.set(deck.name);
          this.deckDescription.set(deck.description ?? '');
          this.deckCards.set(this.hydrateDeckCards(deck.cards, cards));
          this.isLoadingCards.set(false);
          this.isLoadingDeck.set(false);
        },
        error: onError
      });
    }
  }

  private hydrateDeckCards(entries: DeckCardApiEntry[], cards: Card[]): DeckCardEntry[] {
    const notFound: string[] = [];
    const result = entries.flatMap(entry => {
      const card = cards.find(item => item.id === entry.cardId);
      if (!card) notFound.push(entry.cardId);
      return card ? [{ card, quantity: entry.quantity }] : [];
    });
    if (notFound.length > 0) {
      console.warn(`[DeckBuilder] hydrateDeckCards: ${notFound.length}/${entries.length} cards not found in catalog`, notFound);
    }
    return result;
  }

  onSearchInput(event: Event) {
    this.searchTermDebounce$.next((event.target as HTMLInputElement).value);
  }

  onFilterChipClick(chipType: 'Pokémon' | 'Pokemon' | 'Trainer' | 'Energy') {
    this.audioService.playSfx('/audio/button-click.m4a');
    const current = this.activeFilterType();
    this.activeFilterType.set(current === chipType ? null : chipType);
  }

  onEnergyTypeClick(type: string) {
    this.audioService.playSfx('/audio/button-click.m4a');
    const next = this.activeEnergyType() === type ? null : type;
    this.activeEnergyType.set(next);
  }

  onNameInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.deckName.set(value);
  }

  positionTooltip(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const rect = el.getBoundingClientRect();
    const tooltip = el.querySelector<HTMLElement>('.card-quick-tooltip');
    const boundary = el.closest<HTMLElement>('.builder-pane')?.getBoundingClientRect();

    const tooltipW = tooltip?.offsetWidth  || 200;
    const tooltipH = tooltip?.offsetHeight || 120;
    const gap = 10;

    const leftLimit   = boundary?.left   ?? 12;
    const rightLimit  = boundary?.right  ?? window.innerWidth - 12;
    const topLimit    = boundary?.top    ?? 0;
    const bottomLimit = boundary?.bottom ?? window.innerHeight;

    const spaceRight = rightLimit  - rect.right;
    const spaceLeft  = rect.left   - leftLimit;
    const spaceBelow = bottomLimit - rect.bottom;
    const spaceAbove = rect.top    - topLimit;

    const fitsRight = spaceRight >= tooltipW + gap;
    const fitsLeft  = spaceLeft  >= tooltipW + gap;

    const cardCenterY    = rect.top + rect.height / 2;
    const fitsVertically = (cardCenterY - tooltipH / 2) >= topLimit &&
                           (cardCenterY + tooltipH / 2) <= bottomLimit;

    const fitsBelow = spaceBelow >= tooltipH + gap;
    const fitsAbove = spaceAbove >= tooltipH + gap;

    el.classList.remove('tooltip-left', 'tooltip-bottom', 'tooltip-top');

    if (fitsRight && fitsVertically) {
      // default: right side
    } else if (fitsLeft && fitsVertically) {
      el.classList.add('tooltip-left');
    } else if (fitsBelow) {
      el.classList.add('tooltip-bottom');
    } else if (fitsAbove) {
      el.classList.add('tooltip-top');
    } else {
      el.classList.toggle('tooltip-left', spaceLeft > spaceRight);
    }
  }

  onDescriptionInput(event: Event) {
    const value = (event.target as HTMLTextAreaElement).value;
    this.deckDescription.set(value);
  }

  onDeckEntered() {
    this.isDragOverDeck.set(true);
  }

  onDeckExited() {
    this.isDragOverDeck.set(false);
  }

  onPoolEntered() {
    this.isDragOverPool.set(true);
  }

  onPoolExited() {
    this.isDragOverPool.set(false);
  }

  onCardDropFromPool(card: Card) {
    if (this.isReadOnly()) return;
    const isUpdate = this.deckCards().some(dc => dc.card.id === card.id);
    this.addCard(card);
    if (isUpdate) this.animateQuantityBadge(card.id);
    this.animatePoolBadge(card.id);
  }

  onDropInDeck(event: CdkDragDrop<DeckCardEntry[]>) {
    if (this.isReadOnly()) return;
    this.isDragOverDeck.set(false);
    if (event.previousContainer.id === 'card-pool') {
      const card = event.item.data as Card;
      const isUpdate = this.deckCards().some(dc => dc.card.id === card.id);
      this.addCard(card);
      if (isUpdate) this.animateQuantityBadge(card.id);
      this.animatePoolBadge(card.id);
      this.flyCardToDeckCenter(event.dropPoint, card.imageSmallUrl);
    }
  }

  private flyCardToDeckCenter(dropPoint: Point, imageUrl: string): void {
    const deckBody = this.elementRef.nativeElement.querySelector<HTMLElement>('.deck-body');
    if (!deckBody) return;

    const deckRect = deckBody.getBoundingClientRect();
    const centerX = deckRect.left + deckRect.width / 2;
    const centerY = deckRect.top + deckRect.height / 2;

    const ghost = document.createElement('img');
    ghost.src = imageUrl;
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {
      position: 'fixed',
      zIndex: '9999',
      pointerEvents: 'none',
      width: '60px',
      borderRadius: '8px',
      opacity: '0.9',
      left: `${dropPoint.x - 30}px`,
      top: `${dropPoint.y - 30}px`,
      transformOrigin: 'center',
    });
    document.body.appendChild(ghost);

    const cleanup = () => { ghost.parentNode?.removeChild(ghost); };

    if (this.animationService.isMotionReduced()) {
      cleanup();
      return;
    }

    this.animationService.to(ghost, {
      x: centerX - dropPoint.x,
      y: centerY - dropPoint.y,
      scale: 0.35,
      opacity: 0,
      duration: 0.38,
      ease: 'power2.in',
      onComplete: cleanup,
    });
  }

  onGridCardClick(dc: DeckCardEntry) {
    if (this.isReadOnly()) return;
    this.onCardRemove(dc);
  }

  onDropInPool(event: CdkDragDrop<Card[], DeckCardEntry[]>) {
    if (this.isReadOnly()) return;
    this.isDragOverPool.set(false);
    if (event.previousContainer.id === 'deck-all') {
      this.onCardRemove(event.item.data as DeckCardEntry);
    }
  }

  toggleDeckPane() {
    this.deckPaneCollapsed.update(v => !v);
  }

  private addCard(card: Card) {
    const current = this.deckCards();
    const existing = current.find(dc => dc.card.id === card.id);
    const currentQty = existing?.quantity ?? 0;

    const owned = this.ownedQtyMap().get(card.id) ?? 0;
    if (currentQty >= owned) return;

    if (!this.isBasicEnergy(card) && this.getQtyByName(card.name) >= 4) {
      return;
    }

    this.audioService.playSfx('/audio/add_card_deck.mp3');

    if (existing) {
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

  onCardRemove(deckCard: DeckCardEntry, animate = true) {
    if (this.isReadOnly()) return;
    this.audioService.playSfx('/audio/remove_card_deck.mp3');
    const current = this.deckCards();
    if (deckCard.quantity > 1) {
      this.deckCards.set(current.map(dc =>
        dc.card.id === deckCard.card.id ? { ...dc, quantity: dc.quantity - 1 } : dc
      ));
      if (animate) this.animateQuantityBadge(deckCard.card.id);
      this.animatePoolBadge(deckCard.card.id);
    } else {
      if (animate) {
        const el = this.getDeckCardElement(deckCard.card.id);
        if (el) {
          this.animationService.to(el, {
            scale: 0.75,
            opacity: 0,
            duration: 0.18,
            ease: 'power2.in',
            onComplete: () => {
              this.deckCards.set(this.deckCards().filter(dc => dc.card.id !== deckCard.card.id));
              this.animatePoolBadge(deckCard.card.id);
            }
          });
          return;
        }
      }
      this.deckCards.set(current.filter(dc => dc.card.id !== deckCard.card.id));
      this.animatePoolBadge(deckCard.card.id);
    }
  }

  getOwnedQty(cardId: string): number {
    return this.ownedQtyMap().get(cardId) ?? 0;
  }

  getAvailableToAdd(cardId: string): number {
    return this.availableToAddMap().get(cardId) ?? 0;
  }

  onSaveDeck() {
    if (!this.isValid()) return;
    this.audioService.playSfx('/audio/button-click.m4a');
    this.saveError.set(null);
    this.isSaving.set(true);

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
        this.audioService.playSfx('/audio/deck_complete.mp3');
        this.draftService.clear();
        this.router.navigate(['/launcher/decks']);
      },
      error: () => {
        this.isSaving.set(false);
        this.saveError.set(this.translate.instant('DECKS.BUILDER.ERROR_SAVE'));
      }
    });
  }

  onCancel() {
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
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
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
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
    this.audioService.playSfx('/audio/cancel_btn_sfx.mp3');
    this.showCancelModal.set(false);
  }

  getCardQtyInDeck(cardId: string): number {
    return this.deckCards().find(dc => dc.card.id === cardId)?.quantity ?? 0;
  }

  private hasBasicPokemon(): boolean {
    return this.deckCards().some(dc =>
      isPokemonSupertype(dc.card.supertype) && (dc.card.subtypes ?? []).includes('Basic')
    );
  }

  private hasDuplicateViolations(): boolean {
    const countByName = new Map<string, number>();
    for (const dc of this.deckCards()) {
      if (this.isBasicEnergy(dc.card)) continue;
      countByName.set(dc.card.name, (countByName.get(dc.card.name) ?? 0) + dc.quantity);
    }
    for (const count of countByName.values()) {
      if (count > 4) return true;
    }
    return false;
  }

  private getQtyByName(name: string): number {
    return this.deckCards()
      .filter(dc => dc.card.name === name)
      .reduce((sum, dc) => sum + dc.quantity, 0);
  }

  private isBasicEnergy(card: Card): boolean {
    return card.supertype === 'Energy' && (card.subtypes ?? []).includes('Basic');
  }

  private isAceSpec(card: Card): boolean {
    return (card.subtypes ?? []).includes('ACE SPEC');
  }

  onClearAll() {
    if (this.isReadOnly()) return;
    this.audioService.playSfx('/audio/button-click.m4a');
    this.deckCards.set([]);
  }

  onAutoFill() {
    if (this.isReadOnly()) return;
    this.audioService.playSfx('/audio/button-click.m4a');

    const current = [...this.deckCards()];
    const inDeckMap = new Map<string, DeckCardEntry>(current.map(dc => [dc.card.id, { ...dc }]));

    let total = current.reduce((sum, dc) => sum + dc.quantity, 0);
    let aceSpecCount = current
      .filter(dc => this.isAceSpec(dc.card))
      .reduce((sum, dc) => sum + dc.quantity, 0);

    const countByName = new Map<string, number>();
    for (const dc of current) {
      if (this.isBasicEnergy(dc.card)) continue;
      countByName.set(dc.card.name, (countByName.get(dc.card.name) ?? 0) + dc.quantity);
    }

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
        const usedByName = countByName.get(card.name) ?? 0;
        const remainingByName = Math.max(0, 4 - usedByName);
        maxAdd = Math.min(remainingByName, owned - alreadyInDeck);
      }

      const toAdd = Math.min(maxAdd, 60 - total);
      if (toAdd <= 0) continue;

      if (inDeckMap.has(card.id)) {
        inDeckMap.get(card.id)!.quantity += toAdd;
      } else {
        inDeckMap.set(card.id, { card, quantity: toAdd });
      }

      if (this.isAceSpec(card)) aceSpecCount += toAdd;
      if (!this.isBasicEnergy(card)) {
        countByName.set(card.name, (countByName.get(card.name) ?? 0) + toAdd);
      }
      total += toAdd;
    }

    const result = [...inDeckMap.values()];
    result.sort((a, b) =>
      SUPERTYPE_ORDER.indexOf(a.card.supertype) - SUPERTYPE_ORDER.indexOf(b.card.supertype)
    );
    this.deckCards.set(result);
  }

  // Memoized i18n lookups: these run for every card on every change-detection
  // pass, so cache per distinct value and clear the caches on language change.
  private readonly supertypeLabelCache = new Map<string, string>();
  private readonly rarityLabelCache = new Map<string, string>();
  private readonly typeLabelCache = new Map<string, string>();

  translatedRarity(rarity: string): string {
    const cached = this.rarityLabelCache.get(rarity);
    if (cached !== undefined) return cached;
    const label = this.rarityService.getLabel(rarity);
    this.rarityLabelCache.set(rarity, label);
    return label;
  }

  translatedSupertype(supertype: string): string {
    const cached = this.supertypeLabelCache.get(supertype);
    if (cached !== undefined) return cached;
    let label: string;
    if (isPokemonSupertype(supertype)) label = this.translate.instant('POKEDEX.FILTER.POKEMON');
    else if (supertype === 'Trainer') label = this.translate.instant('POKEDEX.FILTER.TRAINER');
    else if (supertype === 'Energy') label = this.translate.instant('POKEDEX.FILTER.ENERGY');
    else label = supertype;
    this.supertypeLabelCache.set(supertype, label);
    return label;
  }

  translatedType(type: string): string {
    const cached = this.typeLabelCache.get(type);
    if (cached !== undefined) return cached;
    const key = `POKEDEX.TYPES_LIST.${type.toUpperCase()}`;
    const translated = this.translate.instant(key);
    const label = translated !== key ? translated : type;
    this.typeLabelCache.set(type, label);
    return label;
  }
}
