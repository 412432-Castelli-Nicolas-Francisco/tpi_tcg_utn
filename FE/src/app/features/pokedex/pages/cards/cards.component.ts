import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { CardItemComponent } from '../../../../shared/components/card-item/card-item.component';
import { CardService } from '../../../../shared/services/card.service';
import { Card, CardPage } from '../../../../shared/models/card.models';

const RARITY_COLORS: Record<string, string> = {
  common: '#9ca3af', uncommon: '#10b981', rare: '#0ea5e9',
  epic: '#a855f7', holo: '#c9a227', legendary: '#f59e0b',
};
const RARITY_GLOWS: Record<string, string> = {
  common: 'rgba(156,163,175,0.3)', uncommon: 'rgba(16,185,129,0.4)',
  rare: 'rgba(14,165,233,0.45)', epic: 'rgba(168,85,247,0.5)',
  holo: 'rgba(201,162,39,0.55)', legendary: 'rgba(245,158,11,0.7)',
};
const RARITY_LABELS: Record<string, string> = {
  common: 'Common', uncommon: 'Uncommon', rare: 'Rare',
  epic: 'Epic', holo: 'Holo Rare', legendary: 'Legendary',
};

@Component({
  selector: 'app-cards',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CardItemComponent],
  host: {
    '(document:keydown.escape)': 'closeSpotlight()',
  },
  template: `
    <div class="cards-page">
      <!-- Header -->
      <div class="cards-header">
        <div class="cards-header-content">
          <h1 class="cards-title">Card Catalog</h1>
          <span class="cards-count">{{ totalElements() }} cards</span>
        </div>

        <!-- Filters -->
        <div class="cards-filters">
          <input
            type="text"
            placeholder="Search cards..."
            [value]="searchTermRaw()"
            (input)="onSearchInput($event)"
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

      <!-- Content -->
      @if (isLoading()) {
        <div class="cards-loading">
          <div class="spinner"></div>
          <span>Loading cards...</span>
        </div>
      } @else if (cards().length === 0) {
        <div class="cards-empty">
          <span class="empty-icon">🔍</span>
          <p>No cards found matching your filters.</p>
        </div>
      } @else {
        <div class="cards-grid">
          @for (card of cards(); track card.id) {
            <app-card-item [card]="card" (cardClick)="openSpotlight($event)" />
          }
        </div>
      }

      <!-- Pagination -->
      @if (totalPages() > 1 && !isLoading()) {
        <div class="cards-pagination">
          <button
            class="pagination-btn"
            [class.disabled]="!hasPrevious()"
            [disabled]="!hasPrevious()"
            (click)="previousPage()"
          >
            Previous
          </button>
          <span class="pagination-info">
            Page {{ displayPageNumber() }} of {{ totalPages() }}
          </span>
          <button
            class="pagination-btn"
            [class.disabled]="!hasNext()"
            [disabled]="!hasNext()"
            (click)="nextPage()"
          >
            Next
          </button>
        </div>
      }
    </div>

    <!-- Card Spotlight Overlay -->
    @if (spotlightCard()) {
      @let card = spotlightCard()!;
      @let rk = rarityKey(card);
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
          <div class="spot-eyebrow">★ {{ rarityLabel(rk) }}</div>

          <div
            #spotCard
            class="spotlight-card"
            [class]="'spotlight-card rarity-' + rk + (hasShimmer(rk) ? ' has-shimmer' : '')"
            (mousemove)="onTiltMove($event)"
            (mouseleave)="onTiltLeave()"
          >
            <div class="spot-card-header">
              <div class="spot-card-name">{{ card.name }}</div>
              @if (card.hp) { <div class="spot-card-hp">❤ {{ card.hp }}</div> }
            </div>
            <div class="spot-card-art">
              <img [src]="card.imageLargeUrl" [alt]="card.name" class="spot-card-img" />
            </div>
            <div class="spot-card-info">
              <div class="spot-card-rarity">★ {{ rarityLabel(rk) }}</div>
              <div class="spot-card-set">{{ card.supertype }}</div>
            </div>
          </div>

          <div class="spotlight-meta">
            @if (card.types?.length) {
              <div class="spotlight-meta-item">
                Type · <strong>{{ card.types![0] }}</strong>
              </div>
            }
            <div class="spotlight-meta-item">
              Rarity · <strong>{{ card.rarity }}</strong>
            </div>
          </div>

          <div class="spotlight-caption">Move cursor to tilt · Esc to close</div>
        </div>
      </div>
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

    /* Pagination */
    .cards-pagination {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 16px;
      padding: 12px 24px 24px;
      flex-shrink: 0;
    }

    .pagination-btn {
      padding: 8px 16px;
      background: rgba(255,255,255,0.05);
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 8px;
      color: var(--text-primary);
      font-size: 0.875rem;
      cursor: pointer;
      transition: all 0.2s;
    }

    .pagination-btn:hover:not(.disabled) {
      border-color: rgba(201,162,39,0.5);
      background: rgba(201,162,39,0.1);
    }

    .pagination-btn.disabled {
      opacity: 0.4;
      cursor: not-allowed;
    }

    .pagination-info {
      font-size: 0.875rem;
      color: rgba(255,255,255,0.6);
      min-width: 120px;
      text-align: center;
    }

    /* ── Card Spotlight Overlay ── */
    .card-spotlight-overlay {
      position: fixed; inset: 0; z-index: 950;
      display: flex; align-items: center; justify-content: center;
      background: radial-gradient(ellipse at center, var(--rarity-bg, rgba(201,162,39,0.15)) 0%, rgba(0,0,0,0.94) 75%);
      backdrop-filter: blur(24px);
      animation: spotIn 0.35s ease both;
      overflow: hidden;
      perspective: 1500px;
    }
    @keyframes spotIn { from { opacity: 0; } to { opacity: 1; } }

    .card-spotlight-overlay::before {
      content: ''; position: absolute; inset: -20%;
      background: radial-gradient(ellipse 40% 50% at 50% 50%, var(--rarity-bg, transparent) 0%, transparent 60%);
      animation: spotAura 6s ease-in-out infinite;
      pointer-events: none;
    }
    @keyframes spotAura {
      0%, 100% { transform: scale(1); opacity: 0.8; }
      50% { transform: scale(1.15); opacity: 1; }
    }

    .card-spotlight-overlay.has-cosmos::after {
      content:''; position:absolute; inset:-50%;
      background:
        radial-gradient(ellipse 30% 40% at 25% 35%, var(--rarity-bg) 0%, transparent 60%),
        radial-gradient(ellipse 35% 35% at 75% 60%, var(--rarity-bg) 0%, transparent 60%);
      animation: cosmosRotate 40s linear infinite;
      pointer-events:none; opacity: 0.6;
    }
    @keyframes cosmosRotate { to { transform: rotate(360deg); } }

    .card-spotlight-stage {
      position: relative;
      display: flex; flex-direction: column; align-items: center; gap: 26px;
      z-index: 2;
      animation: spotStageIn 0.5s 0.15s ease both;
    }
    @keyframes spotStageIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }

    .spot-eyebrow {
      font-family: 'Cinzel', serif; font-size: 10px; font-weight: 600;
      letter-spacing: 0.4em; text-transform: uppercase;
      color: var(--rarity-color, rgba(201,162,39,0.7));
    }

    .spotlight-card {
      position: relative;
      width: 260px; height: 380px;
      border-radius: 18px;
      display: flex; flex-direction: column;
      padding: 12px; gap: 8px;
      background: linear-gradient(165deg, #1a1c2e, #0a0a14);
      border: 2.5px solid var(--rarity-color);
      box-shadow:
        0 50px 100px rgba(0,0,0,0.85),
        0 0 100px var(--rarity-glow),
        inset 0 1px 0 rgba(255,255,255,0.06);
      cursor: pointer;
      transform-style: preserve-3d;
      animation: spotCardIn 0.7s cubic-bezier(0.34,1.56,0.64,1) both;
      transition: transform 0.18s ease-out, box-shadow 0.3s;
      will-change: transform;
    }
    @keyframes spotCardIn {
      0% { opacity: 0; transform: perspective(1000px) translateY(80px) scale(0.6) rotateY(-30deg); }
      60% { opacity: 1; }
      100% { opacity: 1; transform: perspective(1000px) translateY(0) scale(1) rotateY(0); }
    }

    .spotlight-card.has-shimmer::before {
      content:''; position: absolute; inset: 0;
      border-radius: 16px;
      background:
        radial-gradient(circle at var(--mx, 50%) var(--my, 50%), rgba(255,255,255,0.35) 0%, transparent 35%),
        linear-gradient(115deg, transparent 30%, rgba(255,255,255,0.18) 45%, var(--rarity-color) 50%, rgba(255,255,255,0.18) 55%, transparent 70%);
      background-size: 100% 100%, 200% auto;
      animation: cardShimmer 3s linear infinite;
      pointer-events: none;
      mix-blend-mode: overlay;
    }
    @keyframes cardShimmer { to { background-position: 0 0, -200% center; } }

    .spotlight-card.rarity-legendary::after {
      content: ''; position: absolute; inset: -2.5px; border-radius: 20px;
      background: conic-gradient(from var(--holo-angle, 0deg),
        #ff0080, #ff8c00, #ffd700, #00ff00, #00ffff, #0080ff, #8000ff, #ff0080);
      mask: linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0);
      mask-composite: exclude;
      -webkit-mask-composite: xor;
      padding: 2.5px;
      animation: holoSpin 3s linear infinite;
      pointer-events: none;
      z-index: -1;
    }
    @keyframes holoSpin { to { --holo-angle: 360deg; } }

    .spot-card-header {
      display: flex; justify-content: space-between; align-items: flex-start;
    }
    .spot-card-name {
      font-family: 'Cinzel', serif; font-size: 14px; font-weight: 700;
      color: #f0e8d0; max-width: 65%; line-height: 1.2;
    }
    .spot-card-hp {
      font-family: 'Cinzel', serif; font-size: 14px; font-weight: 700;
      color: #10b981;
    }
    .spot-card-art {
      flex: 1; display: flex; align-items: center; justify-content: center;
      border-radius: 10px; overflow: hidden;
      filter: drop-shadow(0 0 20px var(--rarity-color));
    }
    .spot-card-img {
      width: 100%; height: 100%; object-fit: contain;
      animation: cardArtFloat 2.8s ease-in-out infinite;
    }
    @keyframes cardArtFloat {
      0%, 100% { transform: translateY(0); }
      50% { transform: translateY(-6px); }
    }
    .spot-card-info {
      display: flex; justify-content: space-between; align-items: center;
      padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08);
    }
    .spot-card-rarity {
      font-family: 'Cinzel', serif; font-size: 10px; font-weight: 700;
      letter-spacing: 0.2em; text-transform: uppercase;
      color: var(--rarity-color);
    }
    .spot-card-set {
      font-family: 'Cinzel', serif; font-size: 10px;
      color: rgba(240,232,208,0.4);
    }

    .spotlight-meta {
      display: flex; align-items: center; gap: 10px;
      font-family: 'Cinzel', serif; font-size: 10px;
      letter-spacing: 0.1em; color: rgba(240,232,208,0.55);
      text-transform: uppercase;
    }
    .spotlight-meta-item {
      display: flex; align-items: center; gap: 6px;
      padding: 5px 12px;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 999px;
      background: rgba(255,255,255,0.03);
    }
    .spotlight-meta-item strong {
      color: var(--rarity-color);
      font-size: 12px; font-weight: 700;
    }

    .spotlight-caption {
      font-family: 'Cinzel', serif; font-size: 9px;
      letter-spacing: 0.25em; text-transform: uppercase;
      color: rgba(240,232,208,0.3);
      animation: ctaPulse 1.6s ease-in-out infinite;
    }
    @keyframes ctaPulse { 0%,100%{opacity:.4} 50%{opacity:1} }

    .spotlight-close {
      position: absolute; top: 24px; right: 24px;
      width: 42px; height: 42px;
      border-radius: 50%;
      border: 1px solid rgba(255,255,255,0.15);
      background: rgba(0,0,0,0.55);
      color: rgba(255,255,255,0.75);
      cursor: pointer; font-size: 18px;
      display: flex; align-items: center; justify-content: center;
      transition: all 0.2s; z-index: 20;
      backdrop-filter: blur(8px);
    }
    .spotlight-close:hover { border-color: rgba(244,63,94,0.5); color: #f43f5e; background: rgba(244,63,94,0.1); }

    .spotlight-bg-common    { --rarity-bg: rgba(107,114,128,0.15); }
    .spotlight-bg-uncommon  { --rarity-bg: rgba(16,185,129,0.20); }
    .spotlight-bg-rare      { --rarity-bg: rgba(14,165,233,0.22); }
    .spotlight-bg-epic      { --rarity-bg: rgba(168,85,247,0.25); }
    .spotlight-bg-holo      { --rarity-bg: rgba(201,162,39,0.28); }
    .spotlight-bg-legendary { --rarity-bg: rgba(245,158,11,0.32); }

    .spot-rays {
      position: absolute; top: 50%; left: 50%;
      width: 800px; height: 800px;
      transform: translate(-50%, -50%);
      pointer-events: none;
      background: repeating-conic-gradient(
        rgba(255,255,255,0.03) 0deg 10deg,
        transparent 10deg 20deg
      );
      animation: raysRotate 30s linear infinite;
    }
    @keyframes raysRotate { to { transform: translate(-50%, -50%) rotate(360deg); } }
  `,
})
export class CardsComponent implements OnInit {
  private readonly cardService = inject(CardService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly elRef = inject(ElementRef);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  cardsPage = signal<CardPage | null>(null);
  currentPage = signal(0);
  pageSize = signal(20);
  searchTerm = signal('');
  searchTermRaw = signal('');
  selectedType = signal('ALL');
  selectedRarity = signal('ALL');
  isLoading = signal(true);
  spotlightCard = signal<Card | null>(null);

  cards = computed(() => this.cardsPage()?.content ?? []);
  totalElements = computed(() => this.cardsPage()?.totalElements ?? 0);
  totalPages = computed(() => this.cardsPage()?.totalPages ?? 0);
  hasPrevious = computed(() => this.currentPage() > 0);
  hasNext = computed(() => this.currentPage() < this.totalPages() - 1);
  displayPageNumber = computed(() => this.currentPage() + 1);

  private loadSubscription: Subscription | null = null;
  private searchDebounceTimer: ReturnType<typeof setTimeout> | null = null;

  ngOnInit() {
    const params = this.route.snapshot.queryParams;
    const page = parseInt(params['page'], 10);
    if (!isNaN(page) && page >= 0) {
      this.currentPage.set(page);
    }
    if (params['name']) {
      this.searchTerm.set(params['name']);
      this.searchTermRaw.set(params['name']);
    }
    if (params['supertype']) {
      this.selectedType.set(params['supertype']);
    }
    if (params['rarity']) {
      this.selectedRarity.set(params['rarity']);
    }

    this.loadCards();
  }

  private loadCards(): void {
    this.isLoading.set(true);
    this.loadSubscription?.unsubscribe();

    this.loadSubscription = this.cardService.getCards({
      page: this.currentPage(),
      size: this.pageSize(),
      name: this.searchTerm() || undefined,
      supertype: this.selectedType() !== 'ALL' ? this.selectedType() : undefined,
      rarity: this.selectedRarity() !== 'ALL' ? this.selectedRarity() : undefined,
    }).subscribe({
      next: (page) => {
        this.cardsPage.set(page);
        this.isLoading.set(false);
      },
      error: () => {
        this.cardsPage.set(null);
        this.isLoading.set(false);
      },
    });
  }

  private updateUrl(): void {
    const queryParams: Record<string, string | number> = { page: this.currentPage() };
    if (this.searchTerm()) queryParams['name'] = this.searchTerm();
    if (this.selectedType() !== 'ALL') queryParams['supertype'] = this.selectedType();
    if (this.selectedRarity() !== 'ALL') queryParams['rarity'] = this.selectedRarity();

    this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
      replaceUrl: true,
    });
  }

  nextPage(): void {
    this.currentPage.update(p => p + 1);
    this.updateUrl();
    this.loadCards();
  }

  previousPage(): void {
    this.currentPage.update(p => Math.max(0, p - 1));
    this.updateUrl();
    this.loadCards();
  }

  closeSpotlight() { this.spotlightCard.set(null); }

  openSpotlight(card: Card) { this.spotlightCard.set(card); }

  rarityKey(card: Card): string {
    const r = (card.rarity ?? '').toLowerCase();
    if (r.includes('legend') || r.includes('secret')) return 'legendary';
    if (r.includes('ultra') || r.includes('full art')) return 'holo';
    if (r.includes('rare holo') || r.includes('holo')) return 'holo';
    if (r.includes('rare')) return 'rare';
    if (r.includes('uncommon')) return 'uncommon';
    return 'common';
  }

  rarityColor(rk: string): string { return RARITY_COLORS[rk] ?? RARITY_COLORS['common']; }
  rarityGlow(rk: string): string  { return RARITY_GLOWS[rk]  ?? RARITY_GLOWS['common']; }
  rarityLabel(rk: string): string { return RARITY_LABELS[rk] ?? 'Common'; }
  hasShimmer(rk: string): boolean { return ['rare','epic','holo','legendary'].includes(rk); }
  hasCosmos(rk: string): boolean  { return ['epic','holo','legendary'].includes(rk); }

  onTiltMove(event: MouseEvent) {
    const el = (event.currentTarget as HTMLElement);
    const rect = el.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width;
    const py = (event.clientY - rect.top) / rect.height;
    el.style.transform = `perspective(1000px) rotateX(${(py - 0.5) * -16}deg) rotateY(${(px - 0.5) * 18}deg)`;
    el.style.setProperty('--mx', (px * 100) + '%');
    el.style.setProperty('--my', (py * 100) + '%');
  }

  onTiltLeave(event?: MouseEvent) {
    const el = event ? (event.currentTarget as HTMLElement)
      : this.elRef.nativeElement.querySelector('.spotlight-card');
    if (!el) return;
    el.style.transform = 'perspective(1000px) rotateX(0) rotateY(0)';
    el.style.setProperty('--mx', '50%');
    el.style.setProperty('--my', '50%');
  }

  onSearchInput(event: Event) {
    const value = (event.target as HTMLInputElement).value;
    this.searchTermRaw.set(value);

    if (this.searchDebounceTimer) {
      clearTimeout(this.searchDebounceTimer);
    }

    this.searchDebounceTimer = setTimeout(() => {
      this.searchTerm.set(value);
      this.currentPage.set(0);
      this.updateUrl();
      this.loadCards();
      this.searchDebounceTimer = null;
    }, 300);
  }

  onTypeChange(event: Event) {
    this.selectedType.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(0);
    this.updateUrl();
    this.loadCards();
  }

  onRarityChange(event: Event) {
    this.selectedRarity.set((event.target as HTMLSelectElement).value);
    this.currentPage.set(0);
    this.updateUrl();
    this.loadCards();
  }
}
