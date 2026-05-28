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
import { CardItemComponent } from '../../../../shared/components/card-item/card-item.component';
import { CardService } from '../../../../shared/services/card.service';
import { CollectionService } from '../../../../shared/services/collection.service';
import { Card } from '../../../../shared/models/card.models';
import { CollectionItem, CollectionStats } from '../../../../shared/models/collection.models';

const PAGE_SIZE = 20;

const RARITY_DOT: Record<string, string> = {
  'Common': '#9ca3af', 'Uncommon': '#10b981',
  'Rare': '#0ea5e9', 'Ultra Rare': '#c9a227',
};

interface CollCard { card: Card; count: number; typeKey: string; }

@Component({
  selector: 'app-collection-stats',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent],
  template: `
    <div class="collection-page">

      <div class="collection-header">
        <div class="coll-header-stat">
          <span class="coll-header-stat-label">Discovered</span>
          <span class="coll-header-stat-value">{{ ownedCount() }}/{{ totalCards() }}</span>
        </div>
        <div class="coll-header-stat">
          <span class="coll-header-stat-label">Total Copies</span>
          <span class="coll-header-stat-value">{{ totalCopies() }}</span>
        </div>
        <div class="coll-progress-wrap">
          <div class="coll-progress-labels">
            <span>Pokedex Progress</span>
            <span class="coll-pct">{{ completionPct() }}%</span>
          </div>
          <div class="coll-header-progress">
            <div class="coll-header-progress-bar" [style.width.%]="completionPct()"></div>
          </div>
        </div>
      </div>

      <div class="collection-filters">
        <button class="filter-chip" [class.on]="activeFilter() === 'all'" (click)="setFilter('all')">
          All ({{ totalCards() }})
        </button>
        <button class="filter-chip" [class.on]="activeFilter() === 'owned'" (click)="setFilter('owned')">
          Owned ({{ ownedCount() }})
        </button>
        <button class="filter-chip" [class.on]="activeFilter() === 'missing'" (click)="setFilter('missing')">
          Missing ({{ totalCards() - ownedCount() }})
        </button>
        @for (t of typeKeys; track t) {
          <button class="filter-chip" [class.on]="activeFilter() === t" (click)="setFilter(t)">{{ t }}</button>
        }
      </div>

      @if (isLoading()) {
        <div class="collection-grid">
          @for (skeleton of skeletons; track $index) {
            <div class="card-skeleton">
              <div class="skeleton-bar"></div>
              <div class="skeleton-image"></div>
              <div class="skeleton-info">
                <div class="skeleton-name"></div>
                <div class="skeleton-meta"></div>
              </div>
            </div>
          }
        </div>
      } @else if (pageCards().length === 0) {
        <div class="cards-empty">
          <svg class="empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z" />
          </svg>
          <p class="empty-title">No cards found</p>
          <p class="empty-hint">Try changing the filters.</p>
        </div>
      } @else {
        <div class="collection-grid">
          @for (item of pageCards(); track item.card.id) {
            <div
              class="coll-card"
              [class.locked]="item.count === 0"
              (click)="openSpotlight(item)"
              [title]="item.count === 0 ? 'Not discovered' : item.card.name + ' x' + item.count"
            >
              <app-card-item [card]="item.card" (cardClick)="openSpotlight(item)" />
              @if (item.count > 0) {
                <span class="coll-card-badge">x{{ item.count }}</span>
              }
            </div>
          }
        </div>
      }

      @if (!isLoading() && totalElements() > 0) {
        <div class="cards-pagination">
          <button
            class="page-btn page-btn-nav"
            [disabled]="currentPage() === 0"
            (click)="goToPage(currentPage() - 1)"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m15 18-6-6 6-6"/></svg>
            Previous
          </button>

          <div class="page-numbers">
            @for (page of visiblePages(); track page) {
              @if (page === -1) {
                <span class="page-ellipsis">...</span>
              } @else {
                <button
                  class="page-btn page-number"
                  [class.active]="page === currentPage()"
                  (click)="goToPage(page)"
                >
                  {{ page + 1 }}
                </button>
              }
            }
          </div>

          <button
            class="page-btn page-btn-nav"
            [disabled]="currentPage() >= totalPages() - 1"
            (click)="goToPage(currentPage() + 1)"
          >
            Next
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>
          </button>
        </div>

        <div class="cards-pagination-info">
          Showing {{ rangeStart() }}-{{ rangeEnd() }} of {{ totalElements() }}
        </div>
      }
    </div>

    @if (spotlightItem()) {
      @let item = spotlightItem()!;
      @let rk = rarityKey(item.card);
      <div
        class="card-spotlight-overlay"
        [class]="'card-spotlight-overlay spotlight-bg-' + rk + (hasCosmos(rk) ? ' has-cosmos' : '')"
        [style.--rarity-color]="rarityColor(rk)"
        [style.--rarity-glow]="rarityGlow(rk)"
        (click)="spotlightItem.set(null)"
      >
        <button class="spotlight-close" (click)="spotlightItem.set(null)">x</button>
        @if (hasCosmos(rk)) { <div class="spot-rays"></div> }

        <div class="card-spotlight-stage" (click)="$event.stopPropagation()">
          <div class="spot-eyebrow">
            {{ item.count === 0 ? '◆ Not discovered' : '★ ' + rarityLabel(rk) }}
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
                <div class="spot-card-hp">HP {{ item.card.hp }}</div>
              }
            </div>
            <div class="spot-card-art">
              <img [src]="item.card.imageLargeUrl || item.card.imageSmallUrl" [alt]="item.card.name" class="spot-card-img" />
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
              Copies · <strong>{{ item.count === 0 ? '0' : 'x' + item.count }}</strong>
            </div>
          </div>
          <div class="spotlight-caption">
            {{ item.count === 0 ? 'Open packs to discover · Esc to close' : 'Move cursor to tilt · Esc to close' }}
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .collection-page {
      display: flex;
      flex-direction: column;
      height: 100%;
      overflow: hidden;
    }

    .collection-header {
      display: flex;
      align-items: center;
      gap: 20px;
      margin-bottom: 16px;
      padding: 18px 24px;
      background: rgba(10,10,15,0.5);
      border: 1px solid rgba(201,162,39,0.15);
      border-radius: 14px;
      flex-shrink: 0;
    }

    .coll-header-stat {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .coll-header-stat-label {
      font-family: 'Cinzel', serif;
      font-size: 12px;
      letter-spacing: 0.2em;
      text-transform: uppercase;
      color: rgba(240,232,208,0.3);
    }

    .coll-header-stat-value {
      font-family: 'Cinzel', serif;
      font-size: 28px;
      font-weight: 700;
      color: #e8c547;
    }

    .coll-progress-wrap {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .coll-progress-labels {
      display: flex;
      justify-content: space-between;
      font-family: 'Cinzel', serif;
      font-size: 12px;
      letter-spacing: 0.15em;
      text-transform: uppercase;
      color: rgba(240,232,208,0.4);
    }

    .coll-pct { color: #e8c547; font-size: 16px; }

    .coll-header-progress {
      height: 12px;
      background: rgba(255,255,255,0.05);
      border-radius: 999px;
      overflow: hidden;
    }

    .coll-header-progress-bar {
      height: 100%;
      background: linear-gradient(90deg,#8a6e1a,#e8c547);
      box-shadow: 0 0 10px rgba(201,162,39,0.6);
      transition: width 0.4s;
    }

    .collection-filters {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-bottom: 14px;
      flex-shrink: 0;
      justify-content: center;
    }

    .filter-chip {
      padding: 6px 16px;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 999px;
      background: rgba(255,255,255,0.03);
      font-family: 'Cinzel', serif;
      font-size: 11px;
      font-weight: 600;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: rgba(240,232,208,0.5);
      cursor: pointer;
      transition: all 0.2s;
    }

    .filter-chip:hover {
      border-color: rgba(201,162,39,0.35);
      color: rgba(201,162,39,0.8);
    }

    .filter-chip.on {
      border-color: rgba(201,162,39,0.6);
      background: rgba(201,162,39,0.12);
      color: #c9a227;
    }

    .collection-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 24px;
      justify-content: center;
      padding: 16px 32px;
      overflow-y: auto;
      flex: 1;
      max-width: 1280px;
      margin: 0 auto;
      align-content: start;
    }

    .collection-grid::-webkit-scrollbar {
      width: 4px;
    }

    .collection-grid::-webkit-scrollbar-thumb {
      background: rgba(201,162,39,0.25);
      border-radius: 9999px;
    }

    @media (max-width: 1100px) {
      .collection-grid {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
    }

    @media (max-width: 650px) {
      .collection-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 16px;
        padding: 12px 16px;
      }
    }

    .coll-card {
      position: relative;
      cursor: pointer;
    }

    .coll-card.locked {
      filter: grayscale(1) brightness(0.5);
    }

    .coll-card-badge {
      position: absolute;
      top: 8px;
      right: 8px;
      font-family: 'Cinzel', serif;
      font-size: 10px;
      font-weight: 700;
      padding: 3px 7px;
      border-radius: 999px;
      background: rgba(0,0,0,0.8);
      border: 1px solid rgba(201,162,39,0.6);
      color: #e8c547;
      z-index: 10;
      pointer-events: none;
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

    .card-skeleton {
      border-radius: 10px;
      overflow: hidden;
      background: #1a1c2e;
      border: 1px solid rgba(255,255,255,0.06);
    }

    .skeleton-bar {
      height: 4px;
      background: linear-gradient(90deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 100%);
      background-size: 200% 100%;
      animation: shimmer 1.5s ease-in-out infinite;
    }

    .skeleton-image {
      width: 100%;
      aspect-ratio: 245 / 342;
      background: linear-gradient(135deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0.03) 100%);
      background-size: 200% 100%;
      animation: shimmer 1.5s ease-in-out infinite;
    }

    .skeleton-info {
      padding: 10px;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }

    .skeleton-name {
      height: 14px;
      width: 80%;
      border-radius: 4px;
      background: linear-gradient(90deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0.08) 50%, rgba(255,255,255,0.04) 100%);
      background-size: 200% 100%;
      animation: shimmer 1.5s ease-in-out infinite;
    }

    .skeleton-meta {
      height: 10px;
      width: 55%;
      border-radius: 4px;
      background: linear-gradient(90deg, rgba(255,255,255,0.03) 0%, rgba(255,255,255,0.06) 50%, rgba(255,255,255,0.03) 100%);
      background-size: 200% 100%;
      animation: shimmer 1.5s ease-in-out infinite;
    }

    @keyframes shimmer {
      0% { background-position: 200% 0; }
      100% { background-position: -200% 0; }
    }

    /* Spotlight — same as original */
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
  private readonly collectionService = inject(CollectionService);
  private readonly destroyRef = inject(DestroyRef);

  protected pageCards = signal<CollCard[]>([]);
  protected totalElements = signal(0);
  protected totalPages = signal(0);
  currentPage = signal(0);

  activeFilter = signal('all');
  spotlightItem = signal<CollCard | null>(null);
  isLoading = signal(true);

  typeKeys: string[] = [];
  skeletons = Array(PAGE_SIZE).fill(0);

  ownedCount = computed(() => this.pageCards().filter(i => i.count > 0).length);
  totalCards = computed(() => this.totalElements());
  totalCopies = computed(() => this.pageCards().reduce((s, i) => s + i.count, 0));
  completionPct = computed(() => {
    const total = this.totalElements();
    return total ? Math.round((this.ownedCount() / total) * 100) : 0;
  });

  rangeStart = computed(() => this.currentPage() * PAGE_SIZE + 1);
  rangeEnd = computed(() => Math.min((this.currentPage() + 1) * PAGE_SIZE, this.totalElements()));

  visiblePages = computed(() => {
    const total = this.totalPages();
    const current = this.currentPage();
    if (total <= 7) {
      return Array.from({ length: total }, (_, i) => i);
    }
    const pages: number[] = [];
    if (current < 4) {
      for (let i = 0; i < 5; i++) pages.push(i);
      pages.push(-1);
      pages.push(total - 1);
    } else if (current > total - 4) {
      pages.push(0);
      pages.push(-1);
      for (let i = total - 5; i < total; i++) pages.push(i);
    } else {
      pages.push(0);
      pages.push(-1);
      for (let i = current - 1; i <= current + 1; i++) pages.push(i);
      pages.push(-1);
      pages.push(total - 1);
    }
    return pages;
  });

  ngOnInit() {
    this.loadStats();
    this.loadPage();
  }

  loadStats() {
    this.collectionService.getCollectionStats().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (stats: CollectionStats) => {
        this.typeKeys = stats.typeDistribution.map(t => t.supertype);
      }
    });
  }

  setFilter(filter: string) {
    this.activeFilter.set(filter);
    this.loadPage();
  }

  loadPage(page?: number) {
    this.isLoading.set(true);
    const targetPage = page !== undefined ? page : 0;
    this.currentPage.set(targetPage);
    this.collectionService.getMyCollectionPage(targetPage, PAGE_SIZE, this.activeFilter()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.pageCards.set(result.content.map((item: CollectionItem) => ({
          card: item.card,
          count: item.quantity,
          typeKey: item.card.types?.[0] ?? item.card.supertype,
        })));
        this.totalElements.set(result.totalElements);
        this.totalPages.set(result.totalPages);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
      },
    });
  }

  goToPage(page: number) {
    if (page < 0 || page >= this.totalPages()) return;
    this.loadPage(page);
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
    return ({common:'Common',uncommon:'Uncommon',rare:'Rare',epic:'Epic',holo:'Holo Rare',legendary:'Legendary'} as any)[rk]??'Common';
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
