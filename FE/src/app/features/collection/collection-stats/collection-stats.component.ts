import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  HostListener,
  computed,
  inject,
  signal,
  OnInit,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { forkJoin, Subject } from 'rxjs';
import { tap } from 'rxjs/operators';
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CardService } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { Card } from '../../../shared/models/card.models';
import { CollectionItem, CollectionStats } from '../../../shared/models/collection.models';

const PAGE_SIZE = 20;

const RARITY_DOT: Record<string, string> = {
  'Common': '#9ca3af', 'Uncommon': '#10b981',
  'Rare': '#0ea5e9', 'Ultra Rare': '#c9a227',
};

interface CollCard { card: Card; count: number; typeKey: string; }

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, LoadingSpinnerComponent, TranslatePipe],
  templateUrl: './collection-stats.component.html',
  styleUrl: './collection-stats.component.css',
})
export class CollectionStatsComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly collectionService = inject(CollectionService);
  private readonly translate = inject(TranslateService);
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
    const query = this.searchQuery().trim().toLowerCase();
    let items = this.combinedItems();

    if (typeFilter !== 'all') {
      items = items.filter(i => {
        const st = (i.card.supertype ?? '').toLowerCase().replace('é', 'e');
        return st === typeFilter && i.count > 0;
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
  searchQuery = signal('');
  spotlightItem = signal<CollCard | null>(null);
  isLoading = signal(true);

  typeKeys: string[] = [];

  ngOnInit() {
    this.loadData();
  }

  private loadData() {
    this.isLoading.set(true);
    forkJoin({
      cards: this.cardService.getAllCards(),
      owned: this.collectionService.getMyCollection(),
      stats: this.collectionService.getCollectionStats()
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ cards, owned, stats }) => {
        this.allCards.set(cards);
        this.ownedMap.set(new Map(owned.map(i => [i.card.id, i])));
        this.typeKeys = stats.typeDistribution.map(t => t.supertype);
        this.collectionStats.set(stats);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      }
    });
  }

  setFilter(type: 'all' | 'pokemon' | 'trainer' | 'energy') {
    this.activeFilterType.update(current => current === type ? 'all' : type);
  }

  setSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
  }

  @HostListener('document:keydown.escape')
  onEsc() { this.spotlightItem.set(null); }

  openSpotlight(item: CollCard) { this.spotlightItem.set(item); }

  rarityKey(card: Card): string {
    const r = (card.rarity ?? '').toLowerCase();
    if (r.includes('legend') || r.includes('secret')) return 'legendary';
    if (r.includes('ultra') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(rk: string) {
    return ({common:'#9ca3af',uncommon:'#10b981',rare:'#0ea5e9',epic:'#a855f7',holo:'#c9a227',legendary:'#f59e0b'} as any)[rk]??'#9ca3af';
  }

  rarityGlow(rk: string) {
    return ({common:'rgba(156,163,175,0.3)',uncommon:'rgba(16,185,129,0.4)',rare:'rgba(14,165,233,0.45)',epic:'rgba(168,85,247,0.5)',holo:'rgba(201,162,39,0.55)',legendary:'rgba(245,158,11,0.7)'} as any)[rk]??'rgba(156,163,175,0.3)';
  }

  rarityLabel(rk: string) {
    const keys: Record<string, string> = {
      common: 'POKEDEX.FILTER.COMMON',
      uncommon: 'POKEDEX.FILTER.UNCOMMON',
      rare: 'POKEDEX.FILTER.RARE',
      epic: 'COLLECTION.RARITY.EPIC',
      holo: 'COLLECTION.RARITY.HOLO_RARE',
      legendary: 'COLLECTION.RARITY.LEGENDARY',
    };
    return this.translate.instant(keys[rk] ?? 'POKEDEX.FILTER.COMMON');
  }

  hasShimmer(rk: string) { return ['rare','epic','holo','legendary'].includes(rk); }
  hasCosmos(rk: string) { return ['epic','holo','legendary'].includes(rk); }

  onTiltMove(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect();
    const px = (event.clientX - r.left) / r.width;
    const py = (event.clientY - r.top) / r.height;
    el.style.transform = `perspective(1000px) rotateX(${(py-.5)*-16}deg) rotateY(${(px-.5)*18}deg)`;
    el.style.setProperty('--mx', (px*100)+'%');
    el.style.setProperty('--my', (py*100)+'%');
  }

  onTiltLeave(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    el.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    el.style.setProperty('--mx','50%');
    el.style.setProperty('--my','50%');
  }
}
