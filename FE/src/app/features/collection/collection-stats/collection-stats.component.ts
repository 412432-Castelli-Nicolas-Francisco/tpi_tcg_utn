import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { forkJoin } from 'rxjs';
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CardDetailComponent } from '../../pokedex/cards/card-detail/card-detail.component';
import { CardService } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
<<<<<<< HEAD
import { AnimationService } from '../../../core/services/animation.service';
import { Card, ENERGY_TYPES } from '../../../shared/models/card.models';
=======
import { Card } from '../../../shared/models/card.models';
>>>>>>> 43ad4a6 (feat(collection): reuse CardDetailComponent in CollectionView spotlight)
import { CollectionItem, CollectionStats } from '../../../shared/models/collection.models';

interface CollCard { card: Card; count: number; typeKey: string; }

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent, LoadingSpinnerComponent, NgIconComponent, TranslatePipe],
  templateUrl: './collection-stats.component.html',
  styleUrl: './collection-stats.component.css',
})
export class CollectionStatsComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);
  private readonly destroyRef = inject(DestroyRef);

  protected collectionStats = signal<CollectionStats | null>(null);

  private allCards = signal<Card[]>([]);
  private ownedMap = signal<Map<string, CollectionItem>>(new Map());

  protected combinedItems = computed<CollCard[]>(() => {
    return this.allCards().map(card => {
      const owned = this.ownedMap().get(card.id);
      return {
        card,
        count: owned?.quantity ?? 0,
        typeKey: card.types?.[0] ?? card.supertype,
      };
    });
  });

  protected filteredItems = computed<CollCard[]>(() => {
    const typeFilter = this.activeFilterType();
    const energyType = this.activeEnergyType();
    const showAll = this.showAllCards();
    const query = this.searchQuery().trim().toLowerCase();
    let items = this.combinedItems();

    if (!showAll) {
      items = items.filter(i => i.count > 0);
    }

    if (typeFilter !== 'all') {
      items = items.filter(i => {
        const st = (i.card.supertype ?? '').toLowerCase().replace('é', 'e');
        return st === typeFilter;
      });
    }

    if (energyType) {
      items = items.filter(i => {
        if (i.card.types?.includes(energyType)) return true;
        if (i.card.energyProfile?.provides?.includes(energyType)) return true;
        if (i.card.supertype === 'Energy') {
          return i.card.name.startsWith(energyType + ' ') || i.card.name === energyType;
        }
        return false;
      });
    }

    if (query) {
      items = items.filter(i => i.card.name.toLowerCase().includes(query));
    }

    return items;
  });

  protected ownedCount = computed(() => 
    this.combinedItems().filter(i => i.count > 0).length
  );
  protected missingCount = computed(() => this.totalCards() - this.ownedCount());
  protected totalCards = computed(() => 146);
  protected totalCopies = computed(() => 
    this.combinedItems().reduce((s, i) => s + i.count, 0)
  );
  protected completionPct = computed(() =>
    Math.round(this.ownedCount() / this.totalCards() * 100)
  );

  activeFilterType = signal<'all' | 'pokemon' | 'trainer' | 'energy'>('all');
  showAllCards = signal(false);
  activeEnergyType = signal<string | null>(null);

  readonly energyTypes = ENERGY_TYPES;
  searchQuery = signal('');
  spotlightCardId = signal<string | null>(null);
  spotlightCount = signal(0);
  isLoading = signal(true);

  typeKeys: string[] = [];
  readonly skeletonSlots = Array.from({ length: 18 }, (_, i) => i);

  ngOnInit() {
    this.loadData();
  }

  private loadData() {
    this.collectionService.getCollectionView()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ cards, owned, stats }) => {
          this.allCards.set(cards);
          this.ownedMap.set(new Map(owned.map(i => [i.card.id, i])));
          this.typeKeys = stats.typeDistribution.map(t => t.supertype);
          this.collectionStats.set(stats);
        },
      });
  }

  setFilter(type: 'all' | 'pokemon' | 'trainer' | 'energy') {
    this.activeFilterType.update(current => current === type ? 'all' : type);
  }

  toggleShowAll() {
    this.showAllCards.update(v => !v);
  }

  setEnergyType(type: string) {
    this.activeEnergyType.update(current => current === type ? null : type);
  }

  setSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
  }

  openSpotlight(card: Card, count: number) {
    this.spotlightCardId.set(card.id);
    this.spotlightCount.set(count);
  }

  closeSpotlight() {
    this.spotlightCardId.set(null);
    this.spotlightCount.set(0);
  }
}
