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
import { forkJoin } from 'rxjs';
import { CardService } from '../../../../shared/services/card.service';
import { CollectionService } from '../../../../shared/services/collection.service';
import { Card } from '../../../../shared/models/card.models';
import { CollectionStats, CollectionItem } from '../../../../shared/models/collection.models';

const RARITY_DOT: Record<string, string> = {
  'Common': '#9ca3af', 'Uncommon': '#10b981',
  'Rare': '#0ea5e9', 'Ultra Rare': '#c9a227',
};

interface CollCard { card: Card; count: number; typeKey: string; }

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.escape)': 'closeSpotlight()',
  },
  template: `
    <div class="collection-page">

      <!-- Header stats -->
      <div class="collection-header">
        <div class="coll-header-stat">
          <span class="coll-header-stat-label">Owned</span>
          <span class="coll-header-stat-value">{{ stats()?.totalUniqueCards ?? 0 }}/{{ stats()?.totalCardsInSet ?? 146 }}</span>
        </div>
        <div class="coll-header-stat">
          <span class="coll-header-stat-label">Total Copies</span>
          <span class="coll-header-stat-value">{{ stats()?.totalCardsWithQuantity ?? 0 }}</span>
        </div>
        <div class="coll-progress-wrap">
          <div class="coll-progress-labels">
            <span>Collection Progress</span>
            <span class="coll-pct">{{ stats()?.completionPercentage ?? 0 }}%</span>
          </div>
          <div class="coll-header-progress">
            <div class="coll-header-progress-bar" [style.width.%]="stats()?.completionPercentage ?? 0"></div>
          </div>
          @if (missingByRarityEntries().length > 0) {
            <div class="coll-missing-wrap">
              <span class="coll-missing-label">Missing by rarity:</span>
              @for (entry of missingByRarityEntries(); track entry.rarity) {
                <span class="coll-missing-badge">{{ entry.rarity }} ({{ entry.missing }})</span>
              }
            </div>
          }
        </div>
      </div>

      <!-- Filter chips -->
      <div class="collection-filters">
        <button class="filter-chip" [class.on]="activeFilter() === 'all'" (click)="activeFilter.set('all')">
          All ({{ total() }})
        </button>
        <button class="filter-chip" [class.on]="activeFilter() === 'owned'" (click)="activeFilter.set('owned')">
          Owned ({{ ownedCount() }})
        </button>
        <button class="filter-chip" [class.on]="activeFilter() === 'locked'" (click)="activeFilter.set('locked')">
          Locked ({{ total() - ownedCount() }})
        </button>
        @for (t of typeKeys(); track t) {
          <button class="filter-chip" [class.on]="activeFilter() === t" (click)="activeFilter.set(t)">{{ t }}</button>
        }
      </div>

      <!-- Loading -->
      @if (isLoading()) {
        <div class="collection-loading">
          <div class="spinner"></div>
          <span>Loading collection...</span>
        </div>
      }

      <!-- Card grid -->
      @if (!isLoading()) {
        <div class="collection-grid">
          @for (item of filtered(); track item.card.id) {
            <div
              class="coll-card"
              [class.locked]="item.count === 0"
              (click)="openSpotlight(item)"
              [title]="item.count === 0 ? 'Undiscovered' : item.card.name + ' ×' + item.count"
            >
              <div class="coll-card-face">
                @if (item.count > 0) {
                  <span class="coll-card-rarity-dot" [style.background]="rarityDot(item.card)"></span>
                  <span class="coll-card-badge">×{{ item.count }}</span>
                }
                <img [src]="item.card.imageSmallUrl" [alt]="item.card.name" loading="lazy" />
              </div>
              <div class="coll-card-name">{{ item.count === 0 ? '???' : item.card.name }}</div>
            </div>
          }
        </div>
      }

      <!-- Spotlight overlay -->
      @if (spotlightItem()) {
        @let item = spotlightItem()!;
        @let rk = rarityKey(item.card);
        <div
          class="card-spotlight-overlay"
          [class]="'card-spotlight-overlay spotlight-bg-' + rk + (hasCosmos(rk) ? ' has-cosmos' : '')"
          [style.--rarity-color]="rarityColor(rk)"
          [style.--rarity-glow]="rarityGlow(rk)"
          (click)="closeSpotlight()"
        >
          <button class="spotlight-close" (click)="closeSpotlight()" aria-label="Close">✕</button>
          @if (hasCosmos(rk)) { <div class="spot-rays"></div> }

          <div class="card-spotlight-stage" (click)="$event.stopPropagation()">
            <div class="spot-eyebrow">
              {{ item.count === 0 ? '◆ Undiscovered' : '★ ' + rarityLabel(rk) }}
            </div>

            <div
              class="spotlight-card"
              [class]="'spotlight-card rarity-' + rk + (hasShimmer(rk) && item.count > 0 ? ' has-shimmer' : '') + (item.count === 0 ? ' locked-card' : '')"
              (mousemove)="onTiltMove($event)"
              (mouseleave)="onTiltLeave($event)"
            >
              <div class="spot-card-header">
                <div class="spot-card-name">{{ item.count === 0 ? '???' : item.card.name }}</div>
                @if (item.card.hp && item.count > 0) {
                  <div class="spot-card-hp">❤ {{ item.card.hp }}</div>
                }
              </div>
              <div class="spot-card-art">
                <img [src]="item.card.imageSmallUrl" [alt]="item.card.name" class="spot-card-img" />
              </div>
              <div class="spot-card-info">
                <div class="spot-card-rarity">★ {{ item.count === 0 ? '???' : rarityLabel(rk) }}</div>
                <div class="spot-card-set">{{ item.card.supertype }}</div>
              </div>
            </div>

            <div class="spotlight-meta">
              @if (item.card.types?.length && item.count > 0) {
                <div class="spotlight-meta-item">Type · <strong>{{ item.card.types![0] }}</strong></div>
              }
              <div class="spotlight-meta-item">
                Copies · <strong>{{ item.count === 0 ? '0' : '×' + item.count }}</strong>
              </div>
            </div>
            <div class="spotlight-caption">
              {{ item.count === 0 ? 'Open packs to discover · Esc to close' : 'Move cursor to tilt · Esc to close' }}
            </div>
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .collection-page { display:flex; flex-direction:column; height:100%; overflow:hidden; padding:20px 24px 24px; }

    .collection-header { display:flex; align-items:center; gap:20px; margin-bottom:16px; padding:14px 18px; background:rgba(10,10,15,0.5); border:1px solid rgba(201,162,39,0.15); border-radius:14px; flex-shrink:0; }
    .coll-header-stat { display:flex; flex-direction:column; gap:2px; }
    .coll-header-stat-label { font-family:'Cinzel',serif; font-size:9px; letter-spacing:0.2em; text-transform:uppercase; color:rgba(240,232,208,0.3); }
    .coll-header-stat-value { font-family:'Cinzel',serif; font-size:20px; font-weight:700; color:#e8c547; }
    .coll-progress-wrap { flex:1; display:flex; flex-direction:column; gap:6px; }
    .coll-progress-labels { display:flex; justify-content:space-between; font-family:'Cinzel',serif; font-size:9px; letter-spacing:0.15em; text-transform:uppercase; color:rgba(240,232,208,0.4); }
    .coll-pct { color:#e8c547; }
    .coll-header-progress { height:6px; background:rgba(255,255,255,0.05); border-radius:999px; overflow:hidden; }
    .coll-header-progress-bar { height:100%; background:linear-gradient(90deg,#8a6e1a,#e8c547); transition:width 0.4s; }

    .coll-missing-wrap { display:flex; align-items:center; gap:6px; flex-wrap:wrap; margin-top:4px; }
    .coll-missing-label { font-family:'Cinzel',serif; font-size:8px; letter-spacing:0.15em; text-transform:uppercase; color:rgba(240,232,208,0.35); }
    .coll-missing-badge { padding:2px 8px; border:1px solid rgba(255,255,255,0.08); border-radius:999px; background:rgba(255,255,255,0.03); font-family:'Cinzel',serif; font-size:8px; letter-spacing:0.1em; text-transform:uppercase; color:rgba(240,232,208,0.5); }

    .collection-filters { display:flex; gap:6px; flex-wrap:wrap; margin-bottom:14px; flex-shrink:0; }
    .filter-chip { padding:4px 12px; border:1px solid rgba(255,255,255,0.1); border-radius:999px; background:rgba(255,255,255,0.03); font-family:'Cinzel',serif; font-size:9px; font-weight:600; letter-spacing:0.1em; text-transform:uppercase; color:rgba(240,232,208,0.5); cursor:pointer; transition:all 0.2s; }
    .filter-chip:hover { border-color:rgba(201,162,39,0.35); color:rgba(201,162,39,0.8); }
    .filter-chip.on { border-color:rgba(201,162,39,0.6); background:rgba(201,162,39,0.12); color:#c9a227; }

    .collection-loading { display:flex; flex-direction:column; align-items:center; justify-content:center; flex:1; gap:16px; color:rgba(255,255,255,0.5); }
    .spinner { width:40px; height:40px; border:3px solid rgba(201,162,39,0.2); border-top-color:rgba(201,162,39,0.8); border-radius:50%; animation:spin 0.8s linear infinite; }
    @keyframes spin { to { transform:rotate(360deg); } }

    .collection-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(90px,1fr)); gap:12px; overflow-y:auto; flex:1; align-content:start; }
    .collection-grid::-webkit-scrollbar { width:3px; }
    .collection-grid::-webkit-scrollbar-thumb { background:rgba(201,162,39,0.2); border-radius:99px; }

    .coll-card { border-radius:10px; overflow:hidden; border:1px solid rgba(201,162,39,0.15); cursor:pointer; transition:all 0.25s; position:relative; }
    .coll-card:hover { border-color:rgba(201,162,39,0.4); transform:translateY(-4px); box-shadow:0 10px 24px rgba(0,0,0,0.5); }
    .coll-card.locked { filter:grayscale(1) brightness(0.4); border-color:rgba(255,255,255,0.06); }
    .coll-card.locked:hover { filter:grayscale(1) brightness(0.55); transform:translateY(-2px); border-color:rgba(255,255,255,0.12); }
    .coll-card-face { aspect-ratio:2/3; position:relative; overflow:hidden; }
    .coll-card-face img { width:100%; height:100%; object-fit:cover; display:block; }
    .coll-card-badge { position:absolute; top:5px; right:5px; font-family:'Cinzel',serif; font-size:9px; font-weight:700; padding:2px 6px; border-radius:999px; background:rgba(0,0,0,0.75); border:1px solid rgba(201,162,39,0.5); color:#e8c547; z-index:2; }
    .coll-card-rarity-dot { position:absolute; top:5px; left:5px; width:9px; height:9px; border-radius:50%; z-index:2; box-shadow:0 0 4px currentColor; }
    .coll-card-name { font-family:'Cinzel',serif; font-size:9px; text-align:center; padding:5px 4px; color:rgba(240,232,208,0.6); background:rgba(0,0,0,0.5); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }

    /* Spotlight */
    .card-spotlight-overlay { position:fixed; inset:0; z-index:950; display:flex; align-items:center; justify-content:center; background:radial-gradient(ellipse at center,var(--rarity-bg,rgba(201,162,39,0.15)) 0%,rgba(0,0,0,0.94) 75%); backdrop-filter:blur(24px); animation:spotIn 0.35s ease both; overflow:hidden; }
    @keyframes spotIn { from{opacity:0} to{opacity:1} }
    .card-spotlight-overlay::before { content:''; position:absolute; inset:-20%; background:radial-gradient(ellipse 40% 50% at 50% 50%,var(--rarity-bg,transparent) 0%,transparent 60%); animation:spotAura 6s ease-in-out infinite; pointer-events:none; }
    @keyframes spotAura { 0%,100%{transform:scale(1);opacity:0.8} 50%{transform:scale(1.15);opacity:1} }
    .card-spotlight-overlay.has-cosmos::after { content:''; position:absolute; inset:-50%; background:radial-gradient(ellipse 30% 40% at 25% 35%,var(--rarity-bg) 0%,transparent 60%),radial-gradient(ellipse 35% 35% at 75% 60%,var(--rarity-bg) 0%,transparent 60%); animation:cosmosRotate 40s linear infinite; pointer-events:none; opacity:0.6; }
    @keyframes cosmosRotate { to{transform:rotate(360deg)} }
    .card-spotlight-stage { position:relative; display:flex; flex-direction:column; align-items:center; gap:26px; z-index:2; animation:spotStageIn 0.5s 0.15s ease both; }
    @keyframes spotStageIn { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
    .spot-eyebrow { font-family:'Cinzel',serif; font-size:10px; font-weight:600; letter-spacing:0.4em; text-transform:uppercase; color:var(--rarity-color,rgba(201,162,39,0.7)); }
    .spotlight-card { position:relative; width:260px; height:380px; border-radius:18px; display:flex; flex-direction:column; padding:12px; gap:8px; background:linear-gradient(165deg,#1a1c2e,#0a0a14); border:2.5px solid var(--rarity-color); box-shadow:0 50px 100px rgba(0,0,0,0.85),0 0 100px var(--rarity-glow),inset 0 1px 0 rgba(255,255,255,0.06); cursor:pointer; transform-style:preserve-3d; animation:spotCardIn 0.7s cubic-bezier(0.34,1.56,0.64,1) both; transition:transform 0.18s ease-out; will-change:transform; }
    @keyframes spotCardIn { 0%{opacity:0;transform:perspective(1000px) translateY(80px) scale(0.6) rotateY(-30deg)} 60%{opacity:1} 100%{opacity:1;transform:perspective(1000px) translateY(0) scale(1) rotateY(0)} }
    .spotlight-card.has-shimmer::before { content:''; position:absolute; inset:0; border-radius:16px; background:radial-gradient(circle at var(--mx,50%) var(--my,50%),rgba(255,255,255,0.35) 0%,transparent 35%),linear-gradient(115deg,transparent 30%,rgba(255,255,255,0.18) 45%,var(--rarity-color) 50%,rgba(255,255,255,0.18) 55%,transparent 70%); background-size:100% 100%,200% auto; animation:cardShimmer 3s linear infinite; pointer-events:none; mix-blend-mode:overlay; }
    @keyframes cardShimmer { to{background-position:0 0,-200% center} }
    .spotlight-card.locked-card { border-color:rgba(255,255,255,0.1)!important; }
    .spotlight-card.locked-card .spot-card-art { filter:grayscale(1) brightness(0.35) blur(2px); }
    .spot-card-header { display:flex; justify-content:space-between; align-items:flex-start; }
    .spot-card-name { font-family:'Cinzel',serif; font-size:14px; font-weight:700; color:#f0e8d0; max-width:65%; line-height:1.2; }
    .spot-card-hp { font-family:'Cinzel',serif; font-size:14px; font-weight:700; color:#10b981; }
    .spot-card-art { flex:1; display:flex; align-items:center; justify-content:center; border-radius:10px; overflow:hidden; filter:drop-shadow(0 0 20px var(--rarity-color)); }
    .spot-card-img { width:100%; height:100%; object-fit:contain; animation:cardArtFloat 2.8s ease-in-out infinite; }
    @keyframes cardArtFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
    .spot-card-info { display:flex; justify-content:space-between; align-items:center; padding-top:8px; border-top:1px solid rgba(255,255,255,0.08); }
    .spot-card-rarity { font-family:'Cinzel',serif; font-size:10px; font-weight:700; letter-spacing:0.2em; text-transform:uppercase; color:var(--rarity-color); }
    .spot-card-set { font-family:'Cinzel',serif; font-size:10px; color:rgba(240,232,208,0.4); }
    .spotlight-meta { display:flex; align-items:center; gap:10px; font-family:'Cinzel',serif; font-size:10px; letter-spacing:0.1em; color:rgba(240,232,208,0.55); text-transform:uppercase; }
    .spotlight-meta-item { display:flex; align-items:center; gap:6px; padding:5px 12px; border:1px solid rgba(255,255,255,0.1); border-radius:999px; background:rgba(255,255,255,0.03); }
    .spotlight-meta-item strong { color:var(--rarity-color); font-size:12px; font-weight:700; }
    .spotlight-caption { font-family:'Cinzel',serif; font-size:9px; letter-spacing:0.25em; text-transform:uppercase; color:rgba(240,232,208,0.3); animation:ctaPulse 1.6s ease-in-out infinite; }
    @keyframes ctaPulse { 0%,100%{opacity:.4} 50%{opacity:1} }
    .spotlight-close { position:absolute; top:24px; right:24px; width:42px; height:42px; border-radius:50%; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.55); color:rgba(255,255,255,0.75); cursor:pointer; font-size:18px; display:flex; align-items:center; justify-content:center; transition:all 0.2s; z-index:20; backdrop-filter:blur(8px); }
    .spotlight-close:hover { border-color:rgba(244,63,94,0.5); color:#f43f5e; background:rgba(244,63,94,0.1); }
    .spotlight-bg-common    { --rarity-bg:rgba(107,114,128,0.15); }
    .spotlight-bg-uncommon  { --rarity-bg:rgba(16,185,129,0.20); }
    .spotlight-bg-rare      { --rarity-bg:rgba(14,165,233,0.22); }
    .spotlight-bg-epic      { --rarity-bg:rgba(168,85,247,0.25); }
    .spotlight-bg-holo      { --rarity-bg:rgba(201,162,39,0.28); }
    .spotlight-bg-legendary { --rarity-bg:rgba(245,158,11,0.32); }
    .spot-rays { position:absolute; top:50%; left:50%; width:800px; height:800px; transform:translate(-50%,-50%); pointer-events:none; background:repeating-conic-gradient(rgba(255,255,255,0.03) 0deg 10deg,transparent 10deg 20deg); animation:raysRotate 30s linear infinite; }
    @keyframes raysRotate { to{transform:translate(-50%,-50%) rotate(360deg)} }
  `,
})
export class CollectionStatsComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly collectionService = inject(CollectionService);
  private readonly destroyRef = inject(DestroyRef);

  stats = signal<CollectionStats | null>(null);
  allCards = signal<CollCard[]>([]);
  activeFilter = signal('all');
  spotlightItem = signal<CollCard | null>(null);
  isLoading = signal(true);

  typeKeys = computed(() => [...new Set(this.allCards().map(c => c.typeKey))]);

  ownedCount  = computed(() => this.allCards().filter(i => i.count > 0).length);
  total       = computed(() => this.allCards().length);
  totalCopies = computed(() => this.allCards().reduce((s, i) => s + i.count, 0));
  percent     = computed(() => this.total() ? Math.round((this.ownedCount() / this.total()) * 100) : 0);

  missingByRarityEntries = computed(() => {
    const missing = this.stats()?.missingByRarity ?? {};
    return Object.entries(missing)
      .map(([rarity, count]) => ({ rarity, missing: count }))
      .sort((a, b) => b.missing - a.missing);
  });

  filtered = computed(() => {
    const f = this.activeFilter();
    return this.allCards().filter(i => {
      if (f === 'all')    return true;
      if (f === 'owned')  return i.count > 0;
      if (f === 'locked') return i.count === 0;
      return i.typeKey === f;
    });
  });

  ngOnInit() {
    forkJoin({
      stats: this.collectionService.getCollectionStats(),
      myCollection: this.collectionService.getMyCollection(),
      allCards: this.cardService.getCards({ size: 500 }),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ stats, myCollection, allCards }) => {
        this.stats.set(stats);

        const ownedMap = new Map<string, number>();
        for (const item of myCollection) {
          ownedMap.set(item.card.id, item.quantity);
        }

        const all = allCards.content.map(card => ({
          card,
          count: ownedMap.get(card.id) ?? 0,
          typeKey: card.types?.[0] ?? card.supertype,
        }));

        this.allCards.set(all);

        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  closeSpotlight() { this.spotlightItem.set(null); }

  openSpotlight(item: CollCard) { this.spotlightItem.set(item); }

  rarityKey(card: Card): string {
    const r = (card.rarity ?? '').toLowerCase();
    if (r.includes('legend') || r.includes('secret')) return 'legendary';
    if (r.includes('ultra') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(rk: string): string {
    return ({ common: '#9ca3af', uncommon: '#10b981', rare: '#0ea5e9', epic: '#a855f7', holo: '#c9a227', legendary: '#f59e0b' } as Record<string, string>)[rk] ?? '#9ca3af';
  }

  rarityGlow(rk: string): string {
    return ({ common: 'rgba(156,163,175,0.3)', uncommon: 'rgba(16,185,129,0.4)', rare: 'rgba(14,165,233,0.45)', epic: 'rgba(168,85,247,0.5)', holo: 'rgba(201,162,39,0.55)', legendary: 'rgba(245,158,11,0.7)' } as Record<string, string>)[rk] ?? 'rgba(156,163,175,0.3)';
  }

  rarityLabel(rk: string): string {
    return ({ common: 'Common', uncommon: 'Uncommon', rare: 'Rare', epic: 'Epic', holo: 'Holo Rare', legendary: 'Legendary' } as Record<string, string>)[rk] ?? 'Common';
  }

  rarityDot(card: Card): string { return RARITY_DOT[card.rarity] ?? '#9ca3af'; }
  hasShimmer(rk: string): boolean { return ['rare','epic','holo','legendary'].includes(rk); }
  hasCosmos(rk: string): boolean  { return ['epic','holo','legendary'].includes(rk); }

  onTiltMove(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    const r  = el.getBoundingClientRect();
    const px = (event.clientX - r.left) / r.width;
    const py = (event.clientY - r.top) / r.height;
    el.style.transform = `perspective(1000px) rotateX(${(py-.5)*-16}deg) rotateY(${(px-.5)*18}deg)`;
    el.style.setProperty('--mx', (px*100)+'%');
    el.style.setProperty('--my', (py*100)+'%');
  }

  onTiltLeave(event: MouseEvent) {
    const el = event.currentTarget as HTMLElement;
    el.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    el.style.setProperty('--mx','50%'); el.style.setProperty('--my','50%');
  }
}
