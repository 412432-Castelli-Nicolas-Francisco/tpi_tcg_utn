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
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { forkJoin } from 'rxjs';
import { CardItemComponent } from '../../../shared/components/card-item/card-item.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';
import { CardService } from '../../../shared/services/card.service';
import { CollectionService } from '../../../shared/services/collection.service';
import { AnimationService } from '../../../core/services/animation.service';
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
  imports: [CardItemComponent, LoadingSpinnerComponent, NgIconComponent, TranslatePipe],
  templateUrl: './collection-stats.component.html',
  styleUrl: './collection-stats.component.css',
})
export class CollectionStatsComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly collectionService = inject(CollectionService);
  private readonly translate = inject(TranslateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly anim = inject(AnimationService);

  private flyoutTL: gsap.core.Timeline | null = null;
  private flyoutRect: DOMRect | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => this.anim.kill(this.flyoutTL));
  }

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

  readonly energyTypes: { type: string; icon: string }[] = [
    { type: 'Fire',      icon: 'fire_energy_card_vector_symbol_by_biochao_dezrx2m'      },
    { type: 'Water',     icon: 'water_energy_card_vector_symbol_by_biochao_dezrx5f'     },
    { type: 'Grass',     icon: 'grass_energy_card_vector_symbol_by_biochao_dezrx3b'     },
    { type: 'Lightning', icon: 'electric_energy_card_vector_symbol_by_biochao_dezrx16'  },
    { type: 'Psychic',   icon: 'psychic_energy_card_vector_symbol_by_biochao_dezrx4c'   },
    { type: 'Fighting',  icon: 'fighting_energy_card_vector_symbol_by_biochao_dezrx1z'  },
    { type: 'Darkness',  icon: 'dark_energy_card_vector_symbol_by_biochao_dezrx06'      },
    { type: 'Metal',     icon: 'steel_energy_card_vector_symbol_by_biochao_dezrx4z'     },
    { type: 'Fairy',     icon: 'fairy_energy_card_vector_symbol_by_biochao_dezrx1n'     },
    { type: 'Colorless', icon: 'colorless_energy_card_vector_symbol_by_biochao_dezrwzj' },
  ];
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

  @HostListener('document:keydown.escape')
  onEsc() { this.closeSpotlight(); }

  openSpotlight(item: CollCard, event?: MouseEvent) {
    const cardEl = event
      ? (event.currentTarget as HTMLElement).closest('.coll-card') as HTMLElement
      : null;
    this.flyoutRect = cardEl ? cardEl.getBoundingClientRect() : null;
    this.spotlightItem.set(item);

    if (this.anim.isMotionReduced() || !this.flyoutRect) return;

    setTimeout(() => {
      const flyout = document.querySelector('.card-flyout') as HTMLImageElement;
      const overlay = document.querySelector('.card-spotlight-overlay') as HTMLElement;
      if (!flyout || !overlay) return;

      if (!flyout.complete) {
        flyout.onload = () => this.runFlyoutAnim(flyout, overlay);
        flyout.onerror = () => this.anim.set(overlay, { opacity: 1 });
        return;
      }
      this.runFlyoutAnim(flyout, overlay);
    }, 0);
  }

  private runFlyoutAnim(flyout: HTMLElement, overlay: HTMLElement) {
    if (!this.flyoutRect) return;

    const stage = document.querySelector('.card-spotlight-stage') as HTMLElement;
    const spotlightCard = document.querySelector('.spotlight-card') as HTMLElement;

    this.anim.kill(this.flyoutTL);

    const targetW = 260;
    const targetH = 380;
    const cx = (window.innerWidth - targetW) / 2;
    const cy = (window.innerHeight - targetH) / 2;

    this.anim.set(flyout, {
      left: this.flyoutRect.left, top: this.flyoutRect.top,
      width: this.flyoutRect.width, height: this.flyoutRect.height,
      borderRadius: 12, opacity: 1,
    });
    this.anim.set(overlay, { opacity: 0 });
    if (stage) this.anim.set(stage, { opacity: 0, y: 20 });

    const initialGlow = '0 50px 100px rgba(0,0,0,0.85), 0 0 0px var(--rarity-glow), inset 0 1px 0 rgba(255,255,255,0.06)';
    if (spotlightCard) this.anim.set(spotlightCard, {
      opacity: 0, scale: 0.92, y: 0, boxShadow: initialGlow,
    });

    const cardHeader = spotlightCard?.querySelector('.spot-card-header') as HTMLElement;
    const cardInfo = spotlightCard?.querySelector('.spot-card-info') as HTMLElement;
    const eyebrow = stage?.querySelector('.spot-eyebrow') as HTMLElement;
    const meta = stage?.querySelector('.spotlight-meta') as HTMLElement;
    const caption = stage?.querySelector('.spotlight-caption') as HTMLElement;

    if (cardHeader) this.anim.set(cardHeader, { opacity: 0, y: 6 });
    if (cardInfo) this.anim.set(cardInfo, { opacity: 0, y: 6 });
    if (eyebrow) this.anim.set(eyebrow, { opacity: 0, y: 8 });
    if (meta) this.anim.set(meta, { opacity: 0, y: 8 });
    if (caption) this.anim.set(caption, { opacity: 0, y: 8 });

    const finalGlow = '0 50px 100px rgba(0,0,0,0.85), 0 0 100px var(--rarity-glow), inset 0 1px 0 rgba(255,255,255,0.06)';

    this.flyoutTL = this.anim.timeline();
    this.flyoutTL.to(overlay, { opacity: 1, duration: 0.2 }, 0);
    this.flyoutTL.to(flyout, {
      left: cx, top: cy, width: targetW, height: targetH, borderRadius: 18,
      duration: 0.5, ease: 'power2.out',
    }, 0.05);
    this.flyoutTL.to(flyout, { opacity: 0, duration: 0.15, ease: 'power2.inOut' }, 0.40);

    if (spotlightCard) {
      this.flyoutTL.to(spotlightCard, {
        opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(1.2)',
      }, 0.38);
      this.flyoutTL.to(spotlightCard, {
        boxShadow: finalGlow, duration: 0.6, ease: 'power2.out',
      }, 0.38);
    }
    if (stage) this.flyoutTL.to(stage, { opacity: 1, y: 0, duration: 0.1, ease: 'power2.out' }, 0.38);

    if (cardHeader) this.flyoutTL.to(cardHeader, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.50);
    if (eyebrow) this.flyoutTL.to(eyebrow, { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out' }, 0.50);
    if (cardInfo) this.flyoutTL.to(cardInfo, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.56);
    if (meta) this.flyoutTL.to(meta, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.56);
    if (caption) this.flyoutTL.to(caption, { opacity: 1, y: 0, duration: 0.25, ease: 'power2.out' }, 0.62);
  }

  closeSpotlight() {
    if (this.anim.isMotionReduced() || !this.flyoutRect) {
      this.spotlightItem.set(null);
      return;
    }

    const flyout = document.querySelector('.card-flyout') as HTMLElement;
    const overlay = document.querySelector('.card-spotlight-overlay') as HTMLElement;
    const spotlightCard = document.querySelector('.spotlight-card') as HTMLElement;
    if (!flyout || !overlay) { this.spotlightItem.set(null); return; }

    this.anim.kill(this.flyoutTL);

    this.flyoutTL = this.anim.timeline();
    if (spotlightCard) this.flyoutTL.to(spotlightCard, { opacity: 0, y: 0, duration: 0.15, ease: 'power2.in' }, 0);
    this.flyoutTL.to(flyout, { opacity: 1, duration: 0.1 }, 0);
    this.flyoutTL.to(flyout, {
      left: this.flyoutRect.left, top: this.flyoutRect.top,
      width: this.flyoutRect.width, height: this.flyoutRect.height, borderRadius: 12,
      duration: 0.4, ease: 'power2.inOut',
    }, 0.1);
    this.flyoutTL.to(overlay, { opacity: 0, duration: 0.35 }, 0.1);
    this.flyoutTL.call(() => { this.spotlightItem.set(null); });
  }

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
    this.anim.to(el, {
      rotationX: (py - 0.5) * -16, rotationY: (px - 0.5) * 18,
      transformPerspective: 1000,       duration: 0.08, ease: 'power2.out', overwrite: 'auto',
    });
    el.style.setProperty('--mx', (px * 100) + '%');
    el.style.setProperty('--my', (py * 100) + '%');
  }

  onTiltLeave(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    this.anim.to(el, {
      rotationX: 0, rotationY: 0, transformPerspective: 1000,
      duration: 0.15, ease: 'power2.out', overwrite: 'auto',
    });
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  }
}
