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
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { InfiniteScrollDirective } from '../../../shared/directives/infinite-scroll.directive';
import { CardService, CardPage } from '../../../shared/services/card.service';
import { Card } from '../../../shared/models/card.models';
import { CardDetailComponent } from './card-detail/card-detail.component';
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent, LoadingSpinnerComponent, InfiniteScrollDirective, NgIconComponent, TranslatePipe],
  templateUrl: './cards.component.html',
  styleUrl: './cards.component.css',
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
      return { key: 'POKEDEX.COUNT_FILTERED', params: { filtered, total } };
    }
    return { key: 'POKEDEX.COUNT_TOTAL', params: { total } };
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