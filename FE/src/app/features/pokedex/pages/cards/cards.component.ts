import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CardItemComponent } from '../../../../shared/components/card-item/card-item.component';
import { CardService } from '../../../../shared/services/card.service';
import { Card } from '../../../../shared/models/card.models';
import { CardFilterPipe } from '../../../../shared/pipes/card-filter.pipe';
import { CardDetailComponent } from './card-detail/card-detail.component';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent, CardFilterPipe],
  template: `
    <div class="cards-page">
      <!-- Header -->
      <div class="cards-header">
        <div class="cards-header-content">
          @let filteredCount = (allCards() | cardFilter: searchTerm(): selectedType(): selectedRarity()).length;
          <h1 class="cards-title">Catálogo de Cartas</h1>
          <span class="cards-count">{{ filteredCount }} cartas</span>
        </div>

        <!-- Filters -->
        <div class="cards-filters">
          <input
            type="text"
            placeholder="Buscar carta..."
            [value]="searchTerm()"
            (input)="onSearch($event)"
            class="filter-input"
          />
          <select [value]="selectedType()" (change)="onTypeChange($event)" class="filter-select">
            <option value="ALL">Todos los tipos</option>
            <option value="Pokémon">Pokémon</option>
            <option value="Trainer">Entrenador</option>
            <option value="Energy">Energía</option>
          </select>
          <select [value]="selectedRarity()" (change)="onRarityChange($event)" class="filter-select">
            <option value="ALL">Todas las rarezas</option>
            <option value="Common">Común</option>
            <option value="Uncommon">Poco común</option>
            <option value="Rare">Rara</option>
            <option value="Ultra Rare">Ultra Rara</option>
          </select>
        </div>
      </div>

      <!-- Content -->
      @if (isLoading()) {
        <div class="cards-loading">
          <div class="spinner"></div>
          <span>Cargando cartas...</span>
        </div>
      } @else if (filteredCards().length === 0) {
        <div class="cards-empty">
          <span class="empty-icon">🔍</span>
          <p>No se encontraron cartas con esos filtros.</p>
        </div>
      } @else {
        <div class="cards-grid">
          @for (card of pagedCards(); track card.id) {
            <app-card-item [card]="card" (cardClick)="openSpotlight($event)" />
          }
        </div>

        <div class="cards-pagination" aria-label="Paginacion de cartas">
          <button class="pagination-btn" (click)="previousPage()" [disabled]="currentPage() === 1">
            Anterior
          </button>
          <span class="pagination-info">Pagina {{ currentPage() }} de {{ totalPages() }}</span>
          <button
            class="pagination-btn"
            (click)="nextPage()"
            [disabled]="currentPage() === totalPages()"
          >
            Siguiente
          </button>
        </div>
      }
    </div>

    @if (spotlightCard()) {
      <app-card-detail [card]="spotlightCard()!" (close)="closeSpotlight()" />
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
      padding: 24px 24px 16px;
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
      grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
      gap: 16px;
      padding: 16px 24px 24px;
      overflow-y: auto;
      flex: 1;
    }

    .cards-grid::-webkit-scrollbar {
      width: 4px;
    }

    .cards-grid::-webkit-scrollbar-thumb {
      background: rgba(201,162,39,0.25);
      border-radius: 9999px;
    }

    .cards-pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 14px;
      padding: 0 24px 24px;
      flex-shrink: 0;
    }

    .pagination-btn {
      min-width: 104px;
      padding: 8px 14px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 8px;
      color: var(--text-primary);
      font-size: 0.875rem;
      cursor: pointer;
      transition: border-color 0.2s, background 0.2s, opacity 0.2s;
    }

    .pagination-btn:not(:disabled):hover {
      border-color: rgba(201,162,39,0.5);
      background: rgba(201,162,39,0.08);
    }

    .pagination-btn:disabled {
      cursor: not-allowed;
      opacity: 0.45;
    }

    .pagination-info {
      min-width: 112px;
      text-align: center;
      color: rgba(255,255,255,0.55);
      font-size: 0.85rem;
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
    }

    .empty-icon {
      font-size: 3rem;
    }

  `,
})
export class CardsComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cardFilterPipe = new CardFilterPipe();

  allCards = signal<Card[]>([]);
  isLoading = signal(true);
  searchTerm = signal('');
  selectedType = signal('ALL');
  selectedRarity = signal('ALL');
  currentPage = signal(1);
  spotlightCard = signal<Card | null>(null);

  filteredCards = computed(() => {
    return this.cardFilterPipe.transform(
      this.allCards(),
      this.searchTerm(),
      this.selectedType(),
      this.selectedRarity(),
    );
  });

  pagedCards = computed(() => {
    const start = (this.currentPage() - 1) * PAGE_SIZE;
    return this.filteredCards().slice(start, start + PAGE_SIZE);
  });

  totalPages = computed(() => Math.max(1, Math.ceil(this.filteredCards().length / PAGE_SIZE)));

  ngOnInit() {
    this.cardService.getAllCards().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cards => { this.allCards.set(cards); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); },
    });
  }

  closeSpotlight() {
    this.spotlightCard.set(null);
  }

  openSpotlight(card: Card) {
    this.spotlightCard.set(card);
  }

  previousPage() {
    if (this.currentPage() > 1) this.currentPage.update(page => page - 1);
  }

  nextPage() {
    if (this.currentPage() < this.totalPages()) this.currentPage.update(page => page + 1);
  }

  onSearch(event: Event) {
    this.searchTerm.set((event.target as HTMLInputElement).value);
    this.currentPage.set(1);
  }

  onTypeChange(event: Event) {
    this.selectedType.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(1);
  }

  onRarityChange(event: Event) {
    this.selectedRarity.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(1);
  }
}
