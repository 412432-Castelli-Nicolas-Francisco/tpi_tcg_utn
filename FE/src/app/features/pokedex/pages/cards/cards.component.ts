import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject } from 'rxjs';
import { switchMap, tap } from 'rxjs/operators';
import { CardItemComponent } from '../../../../shared/components/card-item/card-item.component';
import { LoadingSpinnerComponent } from '../../../../shared/components/loading-spinner/loading-spinner.component';
import { InfiniteScrollDirective } from '../../../../shared/directives/infinite-scroll.directive';
import { CardService, CardPage } from '../../../../shared/services/card.service';
import { Card } from '../../../../shared/models/card.models';
import { CardDetailComponent } from './card-detail/card-detail.component';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent, LoadingSpinnerComponent, InfiniteScrollDirective],
  template: `
    <div class="cards-page">
      <div class="cards-header">
        <div class="cards-header-content">
          <h1 class="cards-title">Card Catalog</h1>
          <span class="cards-count">{{ countLabel() }}</span>
        </div>

        <div class="cards-filters">
          <input
            type="text"
            placeholder="Search cards..."
            [value]="searchTerm()"
            (input)="onSearch($event)"
            class="filter-input"
          />
          <select [value]="selectedType()" (change)="onTypeChange($event)" class="filter-select">
            <option value="ALL">All Types</option>
            <option value="Pokémon">Pokémon</option>
            <option value="Trainer">Trainer</option>
            <option value="Energy">Energy</option>
          </select>
          <select [value]="selectedRarity()" (change)="onRarityChange($event)" class="filter-select">
            <option value="ALL">All Rarities</option>
            <option value="Common">Common</option>
            <option value="Uncommon">Uncommon</option>
            <option value="Rare">Rare</option>
            <option value="Ultra Rare">Ultra Rare</option>
          </select>
        </div>
      </div>

      @if (isLoadingInitial()) {
        <app-loading-spinner message="Cartas" />
      } @else if (filteredCards().length === 0) {
        <div class="cards-empty">
          <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
          <p class="empty-title">No cards found</p>
          <p class="empty-hint">Try changing the filters or searching a different name.</p>
        </div>
      } @else {
        <div class="cards-grid">
          @for (card of filteredCards(); track card.id) {
            <app-card-item [card]="card" (cardClick)="openSpotlight($event)" />
          }
          @if (totalElements() > 0) {
            <div class="scroll-status">
              {{ countLabel() }}
              @if (isLoading()) { <span class="scroll-loading">Cargando...</span> }
            </div>
            <div class="scroll-sentinel" appInfiniteScroll [appInfiniteScrollDisabled]="!hasMore() || isLoading()" (loadMore)="onLoadMore()"></div>
          }
        </div>
      }
    </div>

    @if (spotlightCardId()) {
      <app-card-detail [cardId]="spotlightCardId()!" (close)="closeSpotlight()" />
    }
  `,
  styles: `
    .cards-page {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
    }

    .cards-header {
      padding: 28px 32px 24px;
      background: linear-gradient(180deg, rgba(10,10,15,0.8) 0%, transparent 100%);
      flex-shrink: 0;
    }

    .cards-header-content {
      display: flex;
      align-items: baseline;
      gap: 12px;
      margin-bottom: 16px;
    }

    .cards-title {
      font-size: 1.5rem;
      font-weight: 700;
      color: var(--text-primary);
    }

    .cards-count {
      font-size: 0.85rem;
      color: rgba(201,162,39,0.7);
    }

    .cards-filters {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
    }

    .filter-input {
      flex: 1;
      min-width: 180px;
      padding: 8px 14px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      color: var(--text-primary);
      font-size: 0.875rem;
      outline: none;
      transition: border-color 0.2s;
    }

    .filter-input:focus {
      border-color: rgba(201,162,39,0.5);
    }

    .filter-input::placeholder {
      color: rgba(255,255,255,0.35);
    }

    .filter-select {
      padding: 8px 14px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      color: var(--text-primary);
      font-size: 0.875rem;
      outline: none;
      cursor: pointer;
      transition: border-color 0.2s;
    }

    .filter-select:focus {
      border-color: rgba(201,162,39,0.5);
    }

    .filter-select option {
      background: #1a1a2e;
      color: var(--text-primary);
    }

    .cards-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 24px;
      justify-content: center;
      padding: 24px 32px;
      overflow-y: auto;
      flex: 1;
      max-width: 1280px;
      margin: 0 auto;
    }

    .cards-grid::-webkit-scrollbar {
      width: 4px;
    }

    .cards-grid::-webkit-scrollbar-thumb {
      background: rgba(201,162,39,0.25);
      border-radius: 9999px;
    }

    @media (max-width: 1100px) {
      .cards-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 650px) {
      .cards-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        padding: 16px 20px;
      }
    }

    .cards-loading {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex: 1;
      gap: 16px;
      color: rgba(255,255,255,0.5);
    }

    .spinner {
      width: 40px;
      height: 40px;
      border: 3px solid rgba(201,162,39,0.2);
      border-top-color: rgba(201,162,39,0.8);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }

    .cards-empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      flex: 1;
      gap: 12px;
      color: rgba(255,255,255,0.4);
      padding: 48px 24px;
    }

    .empty-icon {
      width: 56px;
      height: 56px;
      color: rgba(201,162,39,0.3);
      margin-bottom: 8px;
    }

    .empty-title {
      margin: 0;
      font-size: 1.1rem;
      font-weight: 600;
      color: rgba(240,232,208,0.7);
    }

    .empty-hint {
      margin: 0;
      font-size: 0.875rem;
      color: rgba(240,232,208,0.35);
      text-align: center;
      max-width: 300px;
    }

    .cards-pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 16px 24px 8px;
      flex-shrink: 0;
    }

    .page-numbers {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .page-btn {
      display: flex;
      align-items: center;
      gap: 4px;
      padding: 6px 12px;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 6px;
      background: rgba(255,255,255,0.04);
      color: rgba(240,232,208,0.7);
      font-size: 0.8rem;
      cursor: pointer;
      transition: all 0.15s ease;
    }

    .page-btn:hover:not(:disabled) {
      border-color: rgba(201,162,39,0.4);
      background: rgba(201,162,39,0.08);
      color: rgba(240,232,208,0.9);
    }

    .page-btn:disabled {
      opacity: 0.3;
      cursor: not-allowed;
    }

    .page-btn svg {
      width: 14px;
      height: 14px;
    }

    .page-btn-nav {
      padding: 6px 14px;
    }

    .page-btn.page-number {
      min-width: 36px;
      justify-content: center;
    }

    .page-btn.page-number.active {
      border-color: rgba(201,162,39,0.6);
      background: rgba(201,162,39,0.15);
      color: #c9a227;
      font-weight: 600;
    }

    .page-ellipsis {
      color: rgba(240,232,208,0.3);
      padding: 0 4px;
      font-size: 0.875rem;
    }

    .cards-pagination-info {
      text-align: center;
      padding: 4px 24px 20px;
      font-size: 0.8rem;
      color: rgba(240,232,208,0.4);
      flex-shrink: 0;
    }

    .filtered-badge {
      color: rgba(201,162,39,0.6);
      margin-left: 4px;
    }
  `,
})
export class CardsComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly destroyRef = inject(DestroyRef);

  private allCards = signal<Card[]>([]);
  protected totalElements = signal(0);
  protected isLoading = signal(false);
  protected hasMore = signal(true);
  currentPage = signal(0);

  isLoadingInitial = signal(true);
  searchTerm = signal('');
  selectedType = signal('ALL');
  selectedRarity = signal('ALL');
  spotlightCardId = signal<string | null>(null);

  private pageTrigger$ = new Subject<number>();

  private readonly pageSubscription = this.pageTrigger$.pipe(
    switchMap(page => {
      this.isLoading.set(true);
      this.currentPage.set(page);
      return this.cardService.getCardsPage(
        page,
        PAGE_SIZE,
        this.searchTerm(),
        this.selectedType(),
        this.selectedRarity()
      ).pipe(
        tap({
          next: (result) => {
            if (page === 0) {
              this.allCards.set(result.content);
            } else {
              this.allCards.update(current => [...current, ...result.content]);
            }
            this.totalElements.set(result.totalElements);
            this.hasMore.set(result.content.length === PAGE_SIZE && page < result.totalPages - 1);
            this.isLoading.set(false);
            this.isLoadingInitial.set(false);
          },
          finalize: () => this.isLoading.set(false)
        })
      );
    }),
    takeUntilDestroyed(this.destroyRef)
  ).subscribe();

  filteredCards = computed(() => {
    const term = this.searchTerm().toLowerCase();
    const type = this.selectedType();
    const rarity = this.selectedRarity();

    return this.allCards().filter(card => {
      if (term && !card.name.toLowerCase().includes(term)) return false;
      if (type !== 'ALL' && card.supertype !== type) return false;
      if (rarity !== 'ALL' && card.rarity !== rarity) return false;
      return true;
    });
  });

  countLabel = computed(() => {
    const total = this.totalElements();
    const filtered = this.filteredCards().length;
    if (filtered !== total) {
      return `${filtered} of ${total} cards`;
    }
    return `${total} cards`;
  });

  ngOnInit() {
    this.pageSubscription;
    this.loadPage(0);
  }

  loadPage(page: number) {
    this.pageTrigger$.next(page);
  }

  onLoadMore() {
    if (!this.isLoading() && this.hasMore()) {
      this.loadPage(this.currentPage() + 1);
    }
  }

  closeSpotlight() {
    this.spotlightCardId.set(null);
  }

  openSpotlight(card: Card) {
    this.spotlightCardId.set(card.id);
  }

  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.resetAndLoad();
  }

  onTypeChange(event: Event) {
    this.selectedType.set((event.target as HTMLSelectElement).value);
    this.resetAndLoad();
  }

  onRarityChange(event: Event) {
    this.selectedRarity.set((event.target as HTMLSelectElement).value);
    this.resetAndLoad();
  }

  private resetAndLoad() {
    this.allCards.set([]);
    this.hasMore.set(true);
    this.loadPage(0);
  }
}