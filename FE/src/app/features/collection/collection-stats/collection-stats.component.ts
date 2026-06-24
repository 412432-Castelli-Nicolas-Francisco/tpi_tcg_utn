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
import { NgIconComponent } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { finalize, forkJoin } from 'rxjs';
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { CardDetailComponent } from '../../pokedex/cards/card-detail/card-detail.component';
import { AnimationService } from '../../../core/services/animation.service';
import { CardService, CollectibleCard } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { Card, ENERGY_TYPES } from '../../../shared/models/card.models';
import { CollectionItem, CollectionStats } from '../../../shared/models/collection.models';
import { AudioService } from '../../../shared/services/audio.service';

interface CollCard { card: Card; count: number; typeKey: string; }

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent, CardDetailComponent, NgIconComponent, TranslatePipe],
  templateUrl: './collection-stats.component.html',
  styleUrl: './collection-stats.component.css',
})
export class CollectionStatsComponent implements OnInit {
  private readonly collectionService = inject(CollectionService);
  private readonly cardService = inject(CardService);
  private readonly anim = inject(AnimationService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly audioService = inject(AudioService);

  private flyoutTL: gsap.core.Timeline | null = null;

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
  showEnergyDropdown = signal(false);

  // Non-playable collectible cards: shown ONLY here when this view is active,
  // never mixed with the owned/playable collection nor available for deck building.
  showCollectible = signal(false);
  collectibleCards = signal<CollectibleCard[]>([]);
  collectibleLoaded = signal(false);

  readonly energyTypes = ENERGY_TYPES;
  searchQuery = signal('');
  spotlightCardId = signal<string | null>(null);
  spotlightCount = signal(0);
  isLoading = signal(true);

  constructor() {
    this.destroyRef.onDestroy(() => this.anim.kill(this.flyoutTL));
  }

  typeKeys: string[] = [];
  readonly skeletonSlots = Array.from({ length: 18 }, (_, i) => i);

  ngOnInit() {
    this.loadData();
  }

  private loadData() {
    this.collectionService.getCollectionView()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.isLoading.set(false)),
      )
      .subscribe({
        next: ({ cards, owned, stats }) => {
          this.allCards.set(cards);
          this.ownedMap.set(new Map(owned.map(i => [i.card.id, i])));
          this.typeKeys = stats.typeDistribution.map(t => t.supertype);
          this.collectionStats.set(stats);
        },
        error: (err) => {
          console.error('Error loading collection view', err);
        },
      });
  }

  toggleEnergyDropdown(e: Event) {
    e.stopPropagation();
    this.showEnergyDropdown.update(v => !v);
  }

  @HostListener('document:click')
  onDocumentClick() {
    this.showEnergyDropdown.set(false);
  }

  setFilter(type: 'all' | 'pokemon' | 'trainer' | 'energy') {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.activeFilterType.update(current => current === type ? 'all' : type);
  }

  toggleShowAll() {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.showAllCards.update(v => !v);
  }

  setEnergyType(type: string) {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.activeEnergyType.update(current => current === type ? null : type);
  }

  setSearch(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchQuery.set(value);
  }

  toggleCollectible() {
    this.audioService.playSfx('/audio/button-click.m4a');
    const next = !this.showCollectible();
    this.showCollectible.set(next);
    this.showEnergyDropdown.set(false);
    if (next && !this.collectibleLoaded()) {
      this.cardService
        .getCollectibleCards()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(cards => {
          this.collectibleCards.set(cards);
          this.collectibleLoaded.set(true);
        });
    }
  }

  openSpotlight(card: Card, count: number, event: MouseEvent) {
    this.audioService.playSfx('/audio/card-flip.m4a');
    const cardEl = event.currentTarget as HTMLElement;
    const rect = cardEl?.getBoundingClientRect();

    this.spotlightCardId.set(card.id);
    this.spotlightCount.set(count);

    if (!rect) return;

    this.anim.kill(this.flyoutTL);

    const flyout = document.createElement('img');
    flyout.className = 'card-flyout';
    flyout.src = card.imageLargeUrl || card.imageSmallUrl;
    flyout.alt = card.name;
    flyout.draggable = false;
    document.body.appendChild(flyout);

    this.anim.set(flyout, {
      left: rect.left, top: rect.top,
      width: rect.width, height: rect.height,
      borderRadius: 6, opacity: 1,
    });

    const targetW = Math.min(300, window.innerWidth * 0.74);
    const targetH = targetW * (342 / 245);
    const cx = (window.innerWidth - targetW) / 2;
    const cy = (window.innerHeight - targetH) / 2;

    this.flyoutTL = this.anim.timeline({
      onComplete: () => {
        flyout.remove();
        this.flyoutTL = null;
      },
    });

    this.flyoutTL.to(flyout, {
      left: cx, top: cy,
      width: targetW, height: targetH,
      borderRadius: 18,
      duration: 0.45,
      ease: 'power2.out',
    }, 0);

    this.flyoutTL.to(flyout, {
      opacity: 0,
      duration: 0.25,
    }, 0.5);
  }

  closeSpotlight() {
    this.audioService.playSfx('/audio/button-click.m4a');
    this.anim.kill(this.flyoutTL);
    const existing = document.querySelector('.card-flyout');
    if (existing) existing.remove();
    this.spotlightCardId.set(null);
    this.spotlightCount.set(0);
  }
}
