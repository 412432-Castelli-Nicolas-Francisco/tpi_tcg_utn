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
import { CardDetailComponent } from './card-detail/card-detail.component';

@Component({
  selector: 'app-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent],
  template: `
    <div class="cards-page">
      <!-- Header -->
      <div class="cards-header">
        <div class="cards-header-content">
          <h1 class="cards-title">Catálogo de Cartas</h1>
          <span class="cards-count">{{ filteredCards().length }} cartas</span>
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
          @for (card of filteredCards(); track card.id) {
            <app-card-item [card]="card" (cardClick)="openSpotlight($event)" />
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

  allCards = signal<Card[]>([]);
  isLoading = signal(true);
  searchTerm = signal('');
  selectedType = signal('ALL');
  selectedRarity = signal('ALL');
  spotlightCardId = signal<string | null>(null);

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

  ngOnInit() {
    this.cardService.getAllCards().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: cards => { this.allCards.set(cards); this.isLoading.set(false); },
      error: () => { this.isLoading.set(false); },
    });
  }

  closeSpotlight() { this.spotlightCardId.set(null); }

  openSpotlight(card: Card) { this.spotlightCardId.set(card.id); }

  onSearch(event: Event) { this.searchTerm.set((event.target as HTMLInputElement).value); }
  onTypeChange(event: Event) { this.selectedType.set((event.target as HTMLSelectElement).value); }
  onRarityChange(event: Event) { this.selectedRarity.set((event.target as HTMLSelectElement).value); }
}
