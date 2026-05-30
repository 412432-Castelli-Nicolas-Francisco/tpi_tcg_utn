import { ChangeDetectionStrategy, Component, HostListener, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Subject, catchError, exhaustMap, filter, interval, map, of, take, takeUntil } from 'rxjs';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ShopService } from '../../../../shared/services/shop.service';
import { BoosterPack, CoinPackage, PaymentHistory } from '../../../../shared/models/shop.models';
import { Card } from '../../../../shared/models/card.models';

interface PackDisplay {
  id: number; name: string; priceCoins: number; cardsPerPack: number;
  emoji: string; bg: string; hot: boolean; themeColor: string;
  packColors: { c1: string; c2: string; border: string; glow: string };
  description: string;
}

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

const RARITY_LABELS: Record<string, string> = {
  common: 'Común', uncommon: 'Poco común', rare: 'Rara',
  epic: 'Épica', holo: 'Holográfica', legendary: 'Legendaria',
  'Common': 'Común', 'Uncommon': 'Poco común', 'Rare': 'Rara',
  'Rare Holo': 'Holográfica', 'Rare Holo EX': 'Holo EX', 'Rare Ultra': 'Ultra Rara',
};

const RARITY_COLORS: Record<string, string> = {
  common: '#6b7280', uncommon: '#10b981', rare: '#0ea5e9',
  epic: '#a855f7', holo: '#c9a227', legendary: '#f59e0b',
  'Common': '#6b7280', 'Uncommon': '#10b981', 'Rare': '#0ea5e9',
  'Rare Holo': '#c9a227', 'Rare Holo EX': '#f59e0b', 'Rare Ultra': '#a855f7',
};

const RARITY_GLOWS: Record<string, string> = {
  common: 'rgba(107,114,128,0.3)', uncommon: 'rgba(16,185,129,0.4)', rare: 'rgba(14,165,233,0.5)',
  epic: 'rgba(168,85,247,0.6)', holo: 'rgba(201,162,39,0.6)', legendary: 'rgba(245,158,11,0.8)',
  'Common': 'rgba(107,114,128,0.3)', 'Uncommon': 'rgba(16,185,129,0.4)', 'Rare': 'rgba(14,165,233,0.5)',
  'Rare Holo': 'rgba(201,162,39,0.6)', 'Rare Holo EX': 'rgba(245,158,11,0.8)', 'Rare Ultra': 'rgba(168,85,247,0.6)',
};

const HIGH_RARITIES = new Set(['rare', 'epic', 'holo', 'legendary', 'Rare', 'Rare Holo', 'Rare Holo EX', 'Rare Ultra']);
const EPIC_RARITIES = new Set(['epic', 'holo', 'legendary', 'Rare Holo', 'Rare Holo EX', 'Rare Ultra']);

const PACK_THEMES: Record<number, Partial<PackDisplay>> = {};

const ELEMENT_THEMES: Record<string, Omit<PackDisplay, 'id' | 'name' | 'priceCoins' | 'cardsPerPack' | 'description'>> = {
  Fire:      { emoji: '🔥', bg: 'rgba(239,68,68,0.12)',   hot: false, themeColor: '#ef4444', packColors: { c1: '#3b0f0f', c2: '#1a0000', border: 'rgba(239,68,68,0.7)',   glow: 'rgba(239,68,68,0.5)'   } },
  Water:     { emoji: '💧', bg: 'rgba(14,165,233,0.12)',  hot: false, themeColor: '#0ea5e9', packColors: { c1: '#0c2340', c2: '#030d1a', border: 'rgba(14,165,233,0.7)',  glow: 'rgba(14,165,233,0.5)'  } },
  Grass:     { emoji: '🌿', bg: 'rgba(34,197,94,0.12)',   hot: false, themeColor: '#22c55e', packColors: { c1: '#052e16', c2: '#021208', border: 'rgba(34,197,94,0.7)',   glow: 'rgba(34,197,94,0.5)'   } },
  Lightning: { emoji: '⚡', bg: 'rgba(234,179,8,0.12)',   hot: false, themeColor: '#eab308', packColors: { c1: '#3a2800', c2: '#1a1100', border: 'rgba(234,179,8,0.7)',   glow: 'rgba(234,179,8,0.5)'   } },
  Psychic:   { emoji: '🔮', bg: 'rgba(168,85,247,0.12)',  hot: false, themeColor: '#a855f7', packColors: { c1: '#2e1065', c2: '#0d0028', border: 'rgba(168,85,247,0.7)',  glow: 'rgba(168,85,247,0.5)'  } },
  Fighting:  { emoji: '👊', bg: 'rgba(217,119,6,0.12)',   hot: false, themeColor: '#d97706', packColors: { c1: '#3a1a00', c2: '#1a0a00', border: 'rgba(217,119,6,0.7)',   glow: 'rgba(217,119,6,0.5)'   } },
  Darkness:  { emoji: '🌙', bg: 'rgba(99,102,241,0.12)',  hot: false, themeColor: '#6366f1', packColors: { c1: '#1e1b4b', c2: '#0a091a', border: 'rgba(99,102,241,0.7)',  glow: 'rgba(99,102,241,0.5)'  } },
  Metal:     { emoji: '⚙️', bg: 'rgba(148,163,184,0.12)', hot: false, themeColor: '#94a3b8', packColors: { c1: '#1e293b', c2: '#0a1020', border: 'rgba(148,163,184,0.7)', glow: 'rgba(148,163,184,0.5)' } },
  Colorless: { emoji: '⭐', bg: 'rgba(229,231,235,0.08)', hot: false, themeColor: '#e5e7eb', packColors: { c1: '#1f2937', c2: '#0d1117', border: 'rgba(229,231,235,0.5)', glow: 'rgba(229,231,235,0.3)' } },
  Fairy:     { emoji: '🌸', bg: 'rgba(236,72,153,0.12)',  hot: false, themeColor: '#ec4899', packColors: { c1: '#3b0a20', c2: '#1a0310', border: 'rgba(236,72,153,0.7)',  glow: 'rgba(236,72,153,0.5)'  } },
};

function inferTheme(pack: BoosterPack, index: number): PackDisplay {
  if (pack.elementType && ELEMENT_THEMES[pack.elementType]) {
    const t = ELEMENT_THEMES[pack.elementType];
    return { id: pack.id, name: pack.name, priceCoins: pack.priceCoins, cardsPerPack: pack.cardsPerPack, description: pack.description, ...t };
  }
  const themes = [
    { emoji: '🎴', bg: 'rgba(201,162,39,0.12)', hot: true, themeColor: '#c9a227', packColors: { c1: '#3a2a08', c2: '#1a0f00', border: 'rgba(201,162,39,0.7)', glow: 'rgba(201,162,39,0.5)' } },
    { emoji: '⭐', bg: 'rgba(201,162,39,0.15)', hot: true, themeColor: '#e8c547', packColors: { c1: '#2a1f08', c2: '#0f0b00', border: 'rgba(232,197,71,0.7)', glow: 'rgba(232,197,71,0.5)' } },
    { emoji: '🌟', bg: 'rgba(124,58,237,0.12)', hot: false, themeColor: '#7c3aed', packColors: { c1: '#1f1438', c2: '#0a0316', border: 'rgba(168,85,247,0.6)', glow: 'rgba(168,85,247,0.4)' } },
  ];
  const t = themes[index % themes.length];
  return { id: pack.id, name: pack.name, priceCoins: pack.priceCoins, cardsPerPack: pack.cardsPerPack, description: pack.description, ...t };
}

function typeIcon(types: string[] | undefined): string {
  const map: Record<string, string> = { Fire: '🔥', Water: '💧', Grass: '🌿', Lightning: '⚡', Psychic: '🔮', Fighting: '👊', Darkness: '🌙', Metal: '⚙️', Dragon: '🐲', Colorless: '⭐', Fairy: '🌸' };
  return map[types?.[0] ?? ''] ?? '🃏';
}

function cardToRevealed(card: Card): RevealedCard {
  return {
    id: card.id,
    name: card.name,
    emoji: typeIcon(card.types),
    type: card.types?.[0] ?? card.supertype,
    typeIcon: typeIcon(card.types),
    rarity: card.rarity ?? 'Common',
    hp: card.hp ?? 0,
    isNew: true,
    imageUrl: card.imageSmallUrl ?? '',
  };
}

@Component({
  selector: 'app-shop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DecimalPipe, DatePipe],
  template: `
    <div class="shop-page">
      <div class="shop-header">
        <div>
          <div class="shop-title">Tienda</div>
          <div class="shop-sub">Abrí packs y expandí tu colección</div>
        </div>
        @if (balance() !== null) {
          <div class="balance-wrapper">
            <div class="shop-balance">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <defs><radialGradient id="b-grad" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#e8c547"/><stop offset="100%" stop-color="#8a6e1a"/></radialGradient></defs>
                <circle cx="12" cy="12" r="10" fill="url(#b-grad)" stroke="rgba(201,162,39,0.5)" stroke-width="1"/>
                <text x="12" y="16" text-anchor="middle" font-size="11" font-weight="900" font-family="serif" fill="#0a0a0f">P</text>
              </svg>
              {{ balance() }}
            </div>
            @if (coinDelta(); as delta) {
              <div class="coin-delta">{{ delta }}</div>
            }
          </div>
        }
      </div>

      @if (loading()) {
        <div class="loading-msg">Cargando packs…</div>
      } @else {
        <div class="shop-grid">
          @for (pack of packs(); track pack.id; let i = $index) {
            @let theme = getTheme(pack, i);
            <div class="shop-item" [style.border-color]="theme.packColors.border.replace('0.7','0.25').replace('0.6','0.2').replace('0.5','0.18')">
              <div class="shop-item-img" [style.background]="theme.bg">
                <span class="shop-item-emoji">{{ theme.emoji }}</span>
                @if (theme.hot) { <span class="hot-badge">🔥 HOT</span> }
              </div>
              <div class="shop-item-body">
                <div class="shop-item-name">{{ pack.name }}</div>
                <div class="shop-item-desc">{{ pack.description || (pack.cardsPerPack + ' cartas por pack') }}</div>
                <div class="shop-item-price">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <defs><radialGradient id="coin-grad" cx="35%" cy="30%" r="70%"><stop offset="0%" stop-color="#e8c547"/><stop offset="100%" stop-color="#8a6e1a"/></radialGradient></defs>
                    <circle cx="12" cy="12" r="10" fill="url(#coin-grad)" stroke="rgba(201,162,39,0.5)" stroke-width="1"/>
                    <text x="12" y="16" text-anchor="middle" font-size="11" font-weight="900" font-family="serif" fill="#0a0a0f">P</text>
                  </svg>
                  {{ pack.priceCoins }}
                </div>
                <button class="shop-buy-btn" (click)="openPack(pack, i)" [disabled]="opening()" type="button">
                  {{ opening() ? 'Abriendo…' : 'Comprar' }}
                </button>
              </div>
            </div>
          }
        </div>
      }

      @if (errorMsg()) {
        <div class="error-msg">{{ errorMsg() }}</div>
      }

      <!-- ── Coin Packages ───────────────────────────────────────── -->
      <div class="section-divider"></div>
      <div class="coins-header">
        <div class="coins-title">Buy Coins</div>
        <div class="coins-sub">Top up your balance with real money via Mercado Pago</div>
      </div>

      @if (paymentStatus() === 'success') {
        <div class="payment-toast success">✅ Payment approved! Your coins have been credited.</div>
      }
      @if (paymentStatus() === 'pending') {
        <div class="payment-toast pending">⏳ Payment pending. We'll credit your coins once confirmed.</div>
      }
      @if (paymentStatus() === 'failure') {
        <div class="payment-toast failure">❌ Payment failed. Please try again.</div>
      }

      @if (coinPackagesLoading()) {
        <div class="loading-msg">Loading packages…</div>
      } @else {
        <div class="coins-grid">
          @for (pkg of coinPackages(); track pkg.id) {
            <div class="coin-item">
              <div class="coin-item-icon">🪙</div>
              <div class="coin-item-name">{{ pkg.name }}</div>
              <div class="coin-item-amount">{{ pkg.coins }} coins</div>
              <div class="coin-item-price">$ {{ pkg.priceArs | number:'1.0-0' }} ARS</div>
              <button
                class="mp-btn"
                type="button"
                [disabled]="buyingPackageId() === pkg.id"
                (click)="buyCoins(pkg)"
              >
                @if (buyingPackageId() === pkg.id && confirmingPayment()) {
                  ⏳ Confirmando pago…
                } @else if (buyingPackageId() === pkg.id) {
                  Abriendo MP…
                } @else {
                  <img src="assets/mp-logo.svg" alt="Mercado Pago" class="mp-logo" onerror="this.style.display='none'" />
                  Pay with Mercado Pago
                }
              </button>
            </div>
          }
        </div>
      }

      <!-- ── Purchase History ─────────────────────────────────── -->
      <div class="section-divider"></div>
      <div class="history-header">
        <div class="history-title">Purchase History</div>
        <div class="history-sub">Your approved Mercado Pago transactions</div>
      </div>

      @if (historyLoading()) {
        <div class="loading-msg">Loading history…</div>
      } @else if (paymentHistory().length === 0) {
        <div class="history-empty">No purchases yet</div>
      } @else {
        <div class="history-list">
          @for (item of paymentHistory(); track item.paymentId) {
            <div class="history-row">
              <div class="history-desc">{{ item.description }}</div>
              <div class="history-amount" [class.ars]="item.currency === 'ARS'" [class.coins]="item.currency === 'COINS'">
                @if (item.currency === 'ARS') {
                  $ {{ item.amount | number:'1.0-0' }} ARS
                } @else {
                  🪙 {{ item.amount | number }} coins
                }
              </div>
              <div class="history-status" [class.approved]="item.status === 'APPROVED'" [class.completed]="item.status === 'COMPLETED'">
                {{ item.status }}
              </div>
              <div class="history-date">{{ item.createdAt | date:'dd/MM/yyyy HH:mm' }}</div>
            </div>
          }
        </div>
      }
    </div>

    <!-- Pack Opening Overlay -->
    @if (openingPack()) {
      @let pack = openingPack()!;
      @let theme = openingTheme()!;
      <div class="pack-overlay" (click)="onOverlayClick($event)">
        <div class="pack-cosmos"></div>
        <button class="pack-close" (click)="closePack()" type="button">✕</button>

        <!-- INTRO -->
        @if (phase() === 'intro') {
          <div class="pack-stage" (click)="startOpening()">
            <div class="pack-title-eyebrow">Sobre nuevo</div>
            <div class="pack-title-main">{{ pack.name }}</div>
            <div class="pack-3d"
              [style.--pack-c1]="theme.packColors.c1"
              [style.--pack-c2]="theme.packColors.c2"
              [style.--pack-border]="theme.packColors.border"
              [style.--pack-glow]="theme.packColors.glow"
            >
              <div class="pack-front">
                <div class="pack-header">
                  <div class="pack-brand">Codemon TCG</div>
                  <div class="pack-name-big">{{ pack.name }}</div>
                </div>
                <div class="pack-art">{{ theme.emoji }}</div>
                <div class="pack-footer">
                  <div class="pack-seal">⭐ {{ pack.cardsPerPack }} Cartas</div>
                </div>
              </div>
            </div>
            <div class="pack-cta">⟶ Click para abrir ⟵</div>
          </div>
        }

        <!-- OPENING -->
        @if (phase() === 'opening') {
          <div class="pack-stage">
            <div class="pack-3d tearing"
              [style.--pack-c1]="theme.packColors.c1"
              [style.--pack-c2]="theme.packColors.c2"
              [style.--pack-border]="theme.packColors.border"
              [style.--pack-glow]="theme.packColors.glow"
              [style.--rarity-color]="theme.themeColor"
            >
              <div class="pack-front">
                <div class="pack-header">
                  <div class="pack-brand">Codemon TCG</div>
                  <div class="pack-name-big">{{ pack.name }}</div>
                </div>
                <div class="pack-art">{{ theme.emoji }}</div>
                <div class="pack-footer">
                  <div class="pack-seal">⭐ {{ pack.cardsPerPack }} Cartas</div>
                </div>
              </div>
            </div>
            <div class="pack-burst active" [style.--rarity-color]="theme.themeColor"></div>
          </div>
        }

        <!-- REVEAL -->
        @if (phase() === 'reveal') {
          @let card = currentCard()!;
          <div class="cards-reveal-stage">
            <div class="reveal-counter">
              Carta <span>{{ revealedCount() + 1 }}</span> de <span>{{ cards().length }}</span>
            </div>

            <div class="reveal-card-stack" (click)="flipCard()">
              @for (p of pendingCards(); track $index) {
                <div class="reveal-pending-card"
                  [style.transform]="'translateY('+($index+1)*4+'px) translateX('+($index+1)*2+'px) rotate('+($index+1)*1.5+'deg)'"
                  [style.z-index]="-$index"
                  [style.opacity]="0.6 - $index * 0.15"
                ></div>
              }

              <div class="reveal-card-3d" [class.flipped]="flipped()">
                <div class="reveal-back">
                  <svg class="reveal-back-pb" viewBox="0 0 64 64" fill="none">
                    <circle cx="32" cy="32" r="30" stroke="#c9a227" stroke-width="1.5" opacity="0.6"/>
                    <path d="M2 32 Q2 2 32 2 Q62 2 62 32 Z" fill="rgba(244,63,94,0.4)"/>
                    <path d="M2 32 Q2 62 32 62 Q62 62 62 32 Z" fill="rgba(14,165,233,0.3)"/>
                    <line x1="2" y1="32" x2="62" y2="32" stroke="#c9a227" stroke-width="1" opacity="0.7"/>
                    <circle cx="32" cy="32" r="10" fill="#0a0a0f" stroke="#c9a227" stroke-width="1.5"/>
                    <circle cx="32" cy="32" r="5" fill="#e8c547"/>
                    <circle cx="32" cy="32" r="2" fill="#fff" opacity="0.8"/>
                  </svg>
                </div>
                <div class="reveal-face"
                  [class]="'reveal-face rarity-'+toNormalizedRarity(card.rarity)+(isHighRarity(card.rarity)?' has-shimmer':'')"
                  [style.--rarity-color]="rarityColor(card.rarity)"
                  [style.--rarity-glow]="rarityGlow(card.rarity)"
                >
                  <div class="reveal-card-header">
                    <div class="reveal-card-name">{{ card.name }}</div>
                    <div class="reveal-card-hp">❤ {{ card.hp || '—' }}</div>
                  </div>
                  <div class="reveal-card-art">
                    @if (card.imageUrl) {
                      <img [src]="card.imageUrl" [alt]="card.name" class="reveal-card-img" draggable="false" />
                    } @else {
                      {{ card.emoji }}
                    }
                    <div class="reveal-card-type">{{ card.typeIcon }}</div>
                  </div>
                  <div class="reveal-card-info">
                    <div class="reveal-card-rarity">★ {{ rarityLabel(card.rarity) }}</div>
                    <div class="reveal-card-set">{{ card.id }}</div>
                  </div>
                </div>
              </div>

              @if (flipped() && isEpicRarity(card.rarity)) {
                <div class="rarity-burst" [style.--rarity-color]="rarityColor(card.rarity)"></div>
              }
              @for (p of particles(); track p.id) {
                <div class="legendary-particle" [style.background]="p.color" [style.width.px]="p.size" [style.height.px]="p.size"
                  [style.--tx]="p.tx" [style.--ty]="p.ty" [style.animation-delay]="p.delay+'s'"
                  [style.box-shadow]="'0 0 '+(p.size)+'px '+p.color"></div>
              }
            </div>

            <div class="pending-stack">
              @for (c of cards(); track $index) {
                <div class="pending-pip"
                  [class.revealed]="$index < revealedCount()"
                  [class.current]="$index === revealedCount()"
                ></div>
              }
            </div>
            <div class="tap-hint">
              {{ flipped() ? (isLast() ? 'Click para ver resumen' : 'Click para siguiente') : 'Click para revelar' }}
            </div>
          </div>
        }

        <!-- SUMMARY -->
        @if (phase() === 'summary') {
          <div class="summary-stage">
            <div class="summary-title">¡{{ openingPack()!.name }} abierto!</div>
            <div class="summary-grid" [class.ten]="cards().length === 10" [class.twelve]="cards().length === 12">
              @for (c of cards(); track c.id; let i = $index) {
                <div class="summary-card"
                  [class.has-shimmer]="isHighRarity(c.rarity)"
                  [style.--rarity-color]="rarityColor(c.rarity)"
                  [style.--rarity-glow]="rarityGlow(c.rarity)"
                  [style.animation-delay]="(i*0.08)+'s'"
                >
                  @if (c.isNew) { <span class="new-badge">NUEVO</span> }
                  <div class="summary-art">
                    @if (c.imageUrl) {
                      <img [src]="c.imageUrl" [alt]="c.name" class="summary-card-img" draggable="false" />
                    } @else {
                      {{ c.emoji }}
                    }
                  </div>
                  <div class="summary-name">{{ c.name }}</div>
                  <div class="summary-rarity">{{ rarityLabel(c.rarity) }}</div>
                </div>
              }
            </div>
            <div class="summary-actions">
              <button class="summary-btn" (click)="closePack()" type="button">Cerrar</button>
              <button class="summary-btn primary" (click)="goToCollection()" type="button">🎴 Ir a colección</button>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .shop-page { display:flex; flex-direction:column; height:100%; overflow-y:auto; padding:20px 24px 24px; }
    .shop-page::-webkit-scrollbar { width:3px; }
    .shop-page::-webkit-scrollbar-thumb { background:rgba(201,162,39,0.2); border-radius:99px; }
    .shop-header { margin-bottom:22px; display:flex; align-items:center; justify-content:space-between; }
    .shop-title { font-family:'Cinzel Decorative',serif; font-size:22px; font-weight:900; background:linear-gradient(135deg,#fff,#e8c547,#c9a227); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; }
    .shop-sub { font-size:12px; color:rgba(240,232,208,0.4); margin-top:4px; }
    .shop-balance { display:flex; align-items:center; gap:6px; font-family:'Cinzel',serif; font-size:15px; font-weight:700; color:#c9a227; background:rgba(201,162,39,0.08); border:1px solid rgba(201,162,39,0.2); border-radius:999px; padding:6px 14px; }
    .balance-wrapper { position:relative; display:inline-flex; }
    .coin-delta { position:absolute; top:-4px; left:50%; transform:translateX(-50%); font-family:'Cinzel',serif; font-size:13px; font-weight:700; color:#f43f5e; pointer-events:none; white-space:nowrap; animation:coinFloat 1.4s ease-out forwards; }
    @keyframes coinFloat { 0%{opacity:1;transform:translateX(-50%) translateY(0)} 60%{opacity:1;transform:translateX(-50%) translateY(-28px)} 100%{opacity:0;transform:translateX(-50%) translateY(-44px)} }
    .loading-msg { color:rgba(240,232,208,0.5); font-family:'Cinzel',serif; font-size:13px; padding:40px 0; text-align:center; }
    .error-msg { color:#f43f5e; font-size:12px; margin-top:12px; text-align:center; }

    .shop-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:16px; }
    .shop-item { background:rgba(22,22,34,0.8); border:1px solid rgba(201,162,39,0.15); border-radius:14px; overflow:hidden; cursor:pointer; transition:all 0.25s; display:flex; flex-direction:column; }
    .shop-item:hover { transform:translateY(-3px); box-shadow:0 12px 32px rgba(0,0,0,0.5); }
    .shop-item-img { height:100px; display:flex; align-items:center; justify-content:center; position:relative; }
    .shop-item-emoji { font-size:40px; }
    .hot-badge { position:absolute; top:8px; right:8px; font-family:'Cinzel',serif; font-size:8px; font-weight:700; padding:3px 7px; border-radius:999px; background:rgba(244,63,94,0.8); color:#fff; }
    .shop-item-body { padding:12px; display:flex; flex-direction:column; flex:1; }
    .shop-item-name { font-family:'Cinzel',serif; font-size:11px; font-weight:700; color:#f0e8d0; margin-bottom:4px; }
    .shop-item-desc { font-size:10px; color:rgba(240,232,208,0.4); margin-bottom:8px; flex:1; }
    .shop-item-price { display:flex; align-items:center; gap:6px; font-family:'Cinzel',serif; font-size:13px; font-weight:700; color:#c9a227; margin-bottom:8px; }
    .shop-buy-btn { width:100%; padding:7px; border:none; border-radius:8px; background:linear-gradient(135deg,#8a6e1a,#c9a227); font-family:'Cinzel',serif; font-size:10px; font-weight:700; letter-spacing:0.1em; color:#0a0a0f; cursor:pointer; transition:all 0.2s; }
    .shop-buy-btn:hover:not(:disabled) { filter:brightness(1.15); }
    .shop-buy-btn:disabled { opacity:0.5; cursor:not-allowed; }

    /* Pack Overlay */
    .pack-overlay { position:fixed; inset:0; z-index:1000; background:radial-gradient(ellipse at center,rgba(10,5,20,0.92) 0%,rgba(0,0,0,0.98) 70%); backdrop-filter:blur(20px); display:flex; align-items:center; justify-content:center; animation:packOverlayIn 0.4s ease both; overflow:hidden; }
    @keyframes packOverlayIn { from{opacity:0} to{opacity:1} }
    .pack-cosmos { position:absolute; inset:0; pointer-events:none; overflow:hidden; }
    .pack-cosmos::before,.pack-cosmos::after { content:''; position:absolute; inset:-50%; background:radial-gradient(ellipse 60% 40% at 30% 40%,rgba(124,58,237,0.15) 0%,transparent 60%),radial-gradient(ellipse 50% 50% at 70% 60%,rgba(201,162,39,0.1) 0%,transparent 60%); animation:cosmosRotate 30s linear infinite; }
    .pack-cosmos::after { animation-direction:reverse; animation-duration:50s; opacity:0.5; }
    @keyframes cosmosRotate { from{transform:rotate(0)} to{transform:rotate(360deg)} }
    .pack-close { position:absolute; top:20px; right:20px; z-index:10; width:40px; height:40px; border-radius:50%; border:1px solid rgba(255,255,255,0.15); background:rgba(0,0,0,0.5); color:rgba(255,255,255,0.7); cursor:pointer; font-size:18px; display:flex; align-items:center; justify-content:center; transition:all 0.2s; backdrop-filter:blur(8px); }
    .pack-close:hover { border-color:rgba(244,63,94,0.5); color:#f43f5e; background:rgba(244,63,94,0.1); }

    .pack-stage { position:relative; display:flex; flex-direction:column; align-items:center; gap:32px; z-index:5; }
    .pack-title-eyebrow { font-family:'Cinzel',serif; font-size:11px; font-weight:600; letter-spacing:0.4em; color:rgba(201,162,39,0.6); text-transform:uppercase; animation:fadeUp 0.6s 0.2s both; }
    .pack-title-main { font-family:'Cinzel Decorative',serif; font-size:36px; font-weight:900; background:linear-gradient(135deg,#fff,#e8c547,#c9a227); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; filter:drop-shadow(0 4px 20px rgba(201,162,39,0.4)); animation:fadeUp 0.6s 0.3s both; }
    @keyframes fadeUp { from{opacity:0;transform:translateY(12px)} to{opacity:1;transform:translateY(0)} }

    .pack-3d { position:relative; width:240px; height:340px; cursor:pointer; animation:packIdle 4s ease-in-out infinite,packEntrance 0.8s cubic-bezier(0.34,1.56,0.64,1) both; transform-style:preserve-3d; }
    @keyframes packIdle { 0%,100%{transform:translateY(0) rotate(-2deg)} 50%{transform:translateY(-12px) rotate(2deg)} }
    @keyframes packEntrance { from{opacity:0;transform:translateY(60px) scale(0.7)} to{opacity:1;transform:translateY(0) scale(1)} }
    .pack-3d.tearing { animation:packTear 1.5s cubic-bezier(0.4,0,0.2,1) both; pointer-events:none; }
    @keyframes packTear { 0%{transform:scale(1) rotate(0)} 20%{transform:scale(1.1) rotate(-3deg);filter:brightness(1.3) drop-shadow(0 0 40px var(--rarity-color,#c9a227))} 60%{transform:scale(1.15) rotate(3deg);filter:brightness(1.8) drop-shadow(0 0 80px var(--rarity-color,#c9a227))} 100%{transform:scale(2.5);opacity:0;filter:brightness(3)} }

    .pack-front { position:absolute; inset:0; border-radius:16px; background:linear-gradient(165deg,var(--pack-c1,#1a1530),var(--pack-c2,#0a0816)); border:2px solid var(--pack-border,rgba(201,162,39,0.4)); box-shadow:0 30px 80px rgba(0,0,0,0.6),0 0 60px var(--pack-glow,rgba(201,162,39,0.2)),inset 0 2px 0 rgba(255,255,255,0.1); overflow:hidden; display:flex; flex-direction:column; }
    .pack-front::before { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,0.15) 45%,rgba(201,162,39,0.2) 50%,rgba(255,255,255,0.15) 55%,transparent 70%); background-size:200% auto; animation:packShimmer 3s ease-in-out infinite; pointer-events:none; }
    @keyframes packShimmer { 0%,100%{background-position:-100% center} 50%{background-position:200% center} }

    .pack-header { padding:24px 20px 12px; text-align:center; position:relative; z-index:1; }
    .pack-brand { font-family:'Cinzel',serif; font-size:9px; font-weight:600; letter-spacing:0.3em; color:rgba(255,255,255,0.5); text-transform:uppercase; margin-bottom:6px; }
    .pack-name-big { font-family:'Cinzel Decorative',serif; font-size:16px; font-weight:900; background:linear-gradient(135deg,#e8c547,#c9a227); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; line-height:1; }
    .pack-art { flex:1; display:flex; align-items:center; justify-content:center; font-size:90px; filter:drop-shadow(0 0 30px var(--pack-glow,rgba(201,162,39,0.4))); position:relative; z-index:1; animation:packArtFloat 3s ease-in-out infinite; }
    @keyframes packArtFloat { 0%,100%{transform:scale(1)} 50%{transform:scale(1.08)} }
    .pack-footer { padding:12px 20px 24px; text-align:center; position:relative; z-index:1; }
    .pack-seal { display:inline-flex; align-items:center; gap:6px; padding:4px 12px; border:1px solid rgba(201,162,39,0.4); border-radius:999px; font-family:'Cinzel',serif; font-size:8px; letter-spacing:0.2em; color:#c9a227; text-transform:uppercase; background:rgba(0,0,0,0.3); }

    .pack-cta { font-family:'Cinzel',serif; font-size:12px; font-weight:600; letter-spacing:0.25em; color:rgba(240,232,208,0.6); text-transform:uppercase; animation:ctaPulse 1.6s ease-in-out infinite,fadeUp 0.6s 0.5s both; cursor:pointer; }
    @keyframes ctaPulse { 0%,100%{opacity:0.6} 50%{opacity:1;color:#e8c547} }

    .pack-burst { position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); width:0; height:0; pointer-events:none; z-index:6; }
    .pack-burst.active::before,.pack-burst.active::after { content:''; position:absolute; top:50%; left:50%; transform:translate(-50%,-50%); border-radius:50%; animation:lightBurst 1.5s ease-out both; }
    .pack-burst.active::before { width:600px; height:600px; background:radial-gradient(circle,var(--rarity-color,#c9a227) 0%,transparent 70%); opacity:0; }
    .pack-burst.active::after { width:800px; height:800px; background:radial-gradient(circle,rgba(255,255,255,0.8) 0%,transparent 60%); opacity:0; }
    @keyframes lightBurst { 0%{transform:translate(-50%,-50%) scale(0);opacity:0} 40%{transform:translate(-50%,-50%) scale(0.8);opacity:1} 100%{transform:translate(-50%,-50%) scale(1.5);opacity:0} }

    /* Reveal */
    .cards-reveal-stage { position:relative; display:flex; flex-direction:column; align-items:center; gap:24px; animation:fadeIn 0.5s ease both; width:100%; max-width:800px; padding:0 40px; }
    @keyframes fadeIn { from{opacity:0} to{opacity:1} }
    .reveal-counter { font-family:'Cinzel',serif; font-size:11px; letter-spacing:0.3em; color:rgba(240,232,208,0.5); text-transform:uppercase; }
    .reveal-counter span { color:#e8c547; font-weight:700; }

    .reveal-card-stack { position:relative; width:260px; height:380px; perspective:1200px; cursor:pointer; }
    .reveal-pending-card { position:absolute; inset:0; border-radius:14px; background:linear-gradient(135deg,#1a1c2e,#0a0a14); border:1px solid rgba(201,162,39,0.2); box-shadow:0 8px 20px rgba(0,0,0,0.5); }
    .reveal-card-3d { position:absolute; inset:0; transform-style:preserve-3d; transition:transform 0.7s cubic-bezier(0.34,1.56,0.64,1); }
    .reveal-card-3d.flipped { transform:rotateY(180deg); }
    .reveal-face,.reveal-back { position:absolute; inset:0; border-radius:14px; backface-visibility:hidden; -webkit-backface-visibility:hidden; overflow:hidden; }
    .reveal-back { background:linear-gradient(135deg,#1a1c2e,#0a0a14); border:2px solid rgba(201,162,39,0.3); display:flex; align-items:center; justify-content:center; box-shadow:0 20px 50px rgba(0,0,0,0.7),inset 0 1px 0 rgba(255,255,255,0.05); animation:cardBackFloat 3s ease-in-out infinite; }
    @keyframes cardBackFloat { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
    .reveal-back::before { content:''; position:absolute; inset:6px; border:1px solid rgba(201,162,39,0.2); border-radius:10px; }
    .reveal-back-pb { width:140px; height:140px; filter:drop-shadow(0 0 20px rgba(201,162,39,0.4)); animation:backLogoSpin 8s linear infinite; }
    @keyframes backLogoSpin { to{transform:rotate(360deg)} }

    .reveal-face { transform:rotateY(180deg); display:flex; flex-direction:column; padding:14px; gap:8px; background:linear-gradient(165deg,#1a1c2e,#0a0a14); border:2px solid var(--rarity-color,#c9a227); box-shadow:0 30px 60px rgba(0,0,0,0.6),0 0 40px var(--rarity-glow,rgba(201,162,39,0.4)); }
    .reveal-face.has-shimmer::before { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,0.2) 45%,var(--rarity-color,#c9a227) 50%,rgba(255,255,255,0.2) 55%,transparent 70%); background-size:200% auto; animation:shimmer 3s linear infinite; pointer-events:none; mix-blend-mode:overlay; }
    @keyframes shimmer { 0%{background-position:-100% center} 100%{background-position:200% center} }

    .reveal-card-header { display:flex; justify-content:space-between; align-items:flex-start; }
    .reveal-card-name { font-family:'Cinzel',serif; font-size:14px; font-weight:700; color:#f0e8d0; max-width:60%; line-height:1.2; }
    .reveal-card-hp { font-family:'Cinzel',serif; font-size:14px; font-weight:700; color:#10b981; }
    .reveal-card-art { flex:1; display:flex; align-items:center; justify-content:center; font-size:90px; filter:drop-shadow(0 0 24px var(--rarity-color,rgba(201,162,39,0.3))); position:relative; animation:cardArtFloat 2.5s ease-in-out infinite; }
    @keyframes cardArtFloat { 0%,100%{transform:scale(1) translateY(0)} 50%{transform:scale(1.05) translateY(-4px)} }
    .reveal-card-img { max-width:100%; max-height:100%; object-fit:contain; border-radius:8px; }
    .reveal-card-type { position:absolute; bottom:8px; right:8px; width:28px; height:28px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:16px; background:rgba(0,0,0,0.5); border:1px solid var(--rarity-color); }
    .reveal-card-info { display:flex; justify-content:space-between; align-items:center; padding-top:6px; border-top:1px solid rgba(255,255,255,0.08); }
    .reveal-card-rarity { font-family:'Cinzel',serif; font-size:9px; font-weight:700; letter-spacing:0.2em; text-transform:uppercase; color:var(--rarity-color); }
    .reveal-card-set { font-family:'Cinzel',serif; font-size:9px; color:rgba(240,232,208,0.3); }

    .rarity-burst { position:absolute; inset:-100px; pointer-events:none; display:flex; align-items:center; justify-content:center; animation:rarityBurst 1.2s ease-out both; }
    @keyframes rarityBurst { 0%{opacity:0;transform:scale(0)} 30%{opacity:1;transform:scale(1.2)} 100%{opacity:0;transform:scale(1.8)} }
    .rarity-burst::before { content:''; position:absolute; inset:0; background:radial-gradient(circle,var(--rarity-color,#c9a227) 0%,transparent 60%); border-radius:50%; opacity:0.5; }

    .legendary-particle { position:absolute; border-radius:50%; pointer-events:none; animation:legParticle 1.5s ease-out both; }
    @keyframes legParticle { 0%{opacity:0;transform:translate(0,0) scale(0)} 40%{opacity:1;transform:translate(var(--tx),var(--ty)) scale(1)} 100%{opacity:0;transform:translate(calc(var(--tx)*1.5),calc(var(--ty)*1.5)) scale(0.5)} }

    .pending-stack { display:flex; align-items:center; gap:8px; margin-top:8px; }
    .pending-pip { width:8px; height:12px; border-radius:2px; background:rgba(255,255,255,0.1); transition:all 0.3s; }
    .pending-pip.revealed { background:#c9a227; box-shadow:0 0 6px #c9a227; }
    .pending-pip.current { background:#e8c547; width:10px; height:14px; animation:pulseGlow 1s ease-in-out infinite; }
    @keyframes pulseGlow { 0%,100%{box-shadow:0 0 4px #e8c547} 50%{box-shadow:0 0 12px #e8c547} }

    .tap-hint { font-family:'Cinzel',serif; font-size:11px; letter-spacing:0.3em; color:rgba(240,232,208,0.5); text-transform:uppercase; animation:ctaPulse 1.4s ease-in-out infinite; }

    /* Summary */
    .summary-stage { display:flex; flex-direction:column; align-items:center; gap:28px; width:100%; max-width:900px; padding:40px; animation:fadeIn 0.5s ease both; }
    .summary-title { font-family:'Cinzel Decorative',serif; font-size:28px; font-weight:900; background:linear-gradient(135deg,#fff,#e8c547,#c9a227); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; filter:drop-shadow(0 4px 20px rgba(201,162,39,0.4)); }
    .summary-grid { display:grid; grid-template-columns:repeat(5,1fr); gap:14px; width:100%; }
    .summary-grid.ten { grid-template-columns:repeat(5,1fr); }
    .summary-grid.twelve { grid-template-columns:repeat(4,1fr); }
    .summary-card { aspect-ratio:2/3; border-radius:12px; padding:8px; display:flex; flex-direction:column; gap:4px; border:1.5px solid var(--rarity-color); background:linear-gradient(165deg,#1a1c2e,#0a0a14); box-shadow:0 10px 24px rgba(0,0,0,0.5),0 0 20px var(--rarity-glow); transition:all 0.25s; animation:summaryCardIn 0.5s cubic-bezier(0.34,1.56,0.64,1) both; position:relative; overflow:hidden; }
    .summary-card:hover { transform:translateY(-6px) scale(1.04); }
    @keyframes summaryCardIn { from{opacity:0;transform:translateY(20px) scale(0.85)} to{opacity:1;transform:translateY(0) scale(1)} }
    .summary-card.has-shimmer::before { content:''; position:absolute; inset:0; background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,0.2) 50%,transparent 70%); background-size:200% auto; animation:shimmer 3s linear infinite; pointer-events:none; mix-blend-mode:overlay; }
    .summary-art { flex:1; display:flex; align-items:center; justify-content:center; font-size:42px; overflow:hidden; }
    .summary-card-img { max-width:100%; max-height:100%; object-fit:contain; border-radius:4px; }
    .summary-name { font-family:'Cinzel',serif; font-size:9px; font-weight:700; text-align:center; color:#f0e8d0; }
    .summary-rarity { font-family:'Cinzel',serif; font-size:7px; font-weight:700; letter-spacing:0.15em; text-transform:uppercase; text-align:center; color:var(--rarity-color); }
    .new-badge { position:absolute; top:6px; right:6px; font-size:7px; font-family:'Cinzel',serif; letter-spacing:0.1em; padding:2px 6px; border-radius:999px; background:linear-gradient(135deg,#c9a227,#e8c547); color:#0a0a0f; font-weight:700; }
    .summary-actions { display:flex; gap:12px; }
    .summary-btn { padding:12px 28px; border-radius:12px; border:1px solid rgba(201,162,39,0.2); background:rgba(255,255,255,0.04); font-family:'Cinzel',serif; font-size:11px; font-weight:700; letter-spacing:0.15em; color:rgba(240,232,208,0.6); cursor:pointer; transition:all 0.2s; text-transform:uppercase; }
    .summary-btn:hover { border-color:rgba(201,162,39,0.4); color:#f0e8d0; }
    .summary-btn.primary { background:linear-gradient(135deg,#b8891f,#c9a227,#e8c547,#c9a227); background-size:200% auto; border:none; color:#0a0a0f; }
    .summary-btn.primary:hover { background-position:right center; }

    /* ── Coin Packages ─────────────────────────────────────────── */
    .section-divider { height:1px; background:linear-gradient(90deg,transparent,rgba(201,162,39,0.2),transparent); margin:32px 0 24px; }
    .coins-header { margin-bottom:18px; }
    .coins-title { font-family:'Cinzel Decorative',serif; font-size:18px; font-weight:900; background:linear-gradient(135deg,#fff,#e8c547,#c9a227); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; }
    .coins-sub { font-size:11px; color:rgba(240,232,208,0.4); margin-top:4px; }
    .coins-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(160px,1fr)); gap:16px; }
    .coin-item { background:rgba(22,22,34,0.8); border:1px solid rgba(201,162,39,0.15); border-radius:14px; padding:20px 14px 14px; display:flex; flex-direction:column; align-items:center; gap:8px; transition:all 0.25s; }
    .coin-item:hover { transform:translateY(-3px); box-shadow:0 12px 32px rgba(0,0,0,0.5); border-color:rgba(201,162,39,0.35); }
    .coin-item-icon { font-size:36px; }
    .coin-item-name { font-family:'Cinzel',serif; font-size:11px; font-weight:700; color:#f0e8d0; text-align:center; }
    .coin-item-amount { font-family:'Cinzel',serif; font-size:18px; font-weight:900; color:#e8c547; }
    .coin-item-price { font-size:12px; color:rgba(240,232,208,0.5); }
    .mp-btn { width:100%; margin-top:4px; padding:9px 8px; border:none; border-radius:9px; background:linear-gradient(135deg,#009ee3,#0075c4); font-family:'Cinzel',serif; font-size:9px; font-weight:700; letter-spacing:0.08em; color:#fff; cursor:pointer; transition:all 0.2s; display:flex; align-items:center; justify-content:center; gap:6px; }
    .mp-btn:hover:not(:disabled) { filter:brightness(1.12); }
    .mp-btn:disabled { opacity:0.5; cursor:not-allowed; }
    .mp-logo { height:14px; width:auto; }

    .payment-toast { padding:12px 16px; border-radius:10px; font-size:12px; font-family:'Cinzel',serif; margin-bottom:16px; animation:fadeUp 0.4s ease both; }
    .payment-toast.success { background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); color:#10b981; }
    .payment-toast.pending  { background:rgba(234,179,8,0.12);  border:1px solid rgba(234,179,8,0.35);  color:#eab308; }
    .payment-toast.failure  { background:rgba(244,63,94,0.12);  border:1px solid rgba(244,63,94,0.35);  color:#f43f5e; }

    /* ── Purchase History ──────────────────────────────────────── */
    .history-header { margin-bottom:18px; }
    .history-title { font-family:'Cinzel Decorative',serif; font-size:18px; font-weight:900; background:linear-gradient(135deg,#fff,#e8c547,#c9a227); -webkit-background-clip:text; -webkit-text-fill-color:transparent; background-clip:text; }
    .history-sub { font-size:11px; color:rgba(240,232,208,0.4); margin-top:4px; }
    .history-empty { padding:24px; text-align:center; font-family:'Cinzel',serif; font-size:12px; color:rgba(240,232,208,0.3); letter-spacing:0.15em; border:1px solid rgba(201,162,39,0.1); border-radius:12px; background:rgba(0,0,0,0.2); }
    .history-list { display:flex; flex-direction:column; gap:8px; }
    .history-row { display:grid; grid-template-columns:1fr auto auto auto; gap:12px; align-items:center; padding:12px 16px; background:rgba(0,0,0,0.3); border:1px solid rgba(201,162,39,0.12); border-radius:10px; transition:border-color 0.2s; }
    .history-row:hover { border-color:rgba(201,162,39,0.3); }
    .history-desc { font-family:'Cinzel',serif; font-size:11px; font-weight:700; color:#f0e8d0; }
    .history-amount { font-family:'Cinzel',serif; font-size:12px; font-weight:700; white-space:nowrap; }
    .history-amount.ars { color:#10b981; }
    .history-amount.coins { color:#e8c547; }
    .history-status { font-size:9px; font-family:'Cinzel',serif; font-weight:700; letter-spacing:0.1em; padding:3px 8px; border-radius:999px; white-space:nowrap; }
    .history-status.approved { background:rgba(16,185,129,0.15); color:#10b981; border:1px solid rgba(16,185,129,0.3); }
    .history-status.completed { background:rgba(201,162,39,0.15); color:#c9a227; border:1px solid rgba(201,162,39,0.3); }
    .history-date { font-size:10px; color:rgba(240,232,208,0.35); white-space:nowrap; }
  `,
})
export class ShopComponent implements OnInit, OnDestroy {
  private readonly shopService = inject(ShopService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

  packs    = signal<BoosterPack[]>([]);
  loading  = signal(true);
  opening  = signal(false);
  readonly balance = computed(() => this.shopService.balance());
  errorMsg = signal('');

  // Payment history
  paymentHistory  = signal<PaymentHistory[]>([]);
  historyLoading  = signal(true);

  // Coin packages
  coinPackages        = signal<CoinPackage[]>([]);
  coinPackagesLoading = signal(true);
  buyingPackageId     = signal<string | null>(null);
  confirmingPayment   = signal(false);
  paymentStatus       = signal<'success' | 'pending' | 'failure' | null>(null);

  coinDelta    = signal<number | null>(null);
  openingPack  = signal<BoosterPack | null>(null);
  openingTheme = signal<ReturnType<typeof inferTheme> | null>(null);
  phase        = signal<'intro' | 'opening' | 'reveal' | 'summary'>('intro');
  cards        = signal<RevealedCard[]>([]);
  revealedCount = signal(0);
  flipped      = signal(false);
  particles    = signal<{ id: number; tx: string; ty: string; color: string; size: number; delay: number }[]>([]);

  currentCard  = () => this.cards()[this.revealedCount()];
  isLast       = () => this.revealedCount() === this.cards().length - 1;
  pendingCards = () => this.cards().slice(this.revealedCount() + 1, this.revealedCount() + 4);

  ngOnInit() {
    this.shopService.getPacks().subscribe({
      next: p => { this.packs.set(p); this.loading.set(false); },
      error: () => { this.loading.set(false); this.errorMsg.set('No se pudieron cargar los packs.'); },
    });
    this.shopService.getBalance().subscribe({ error: () => {} });

    this.shopService.getCoinPackages().subscribe({
      next: pkgs => { this.coinPackages.set(pkgs); this.coinPackagesLoading.set(false); },
      error: () => this.coinPackagesLoading.set(false),
    });

    this.shopService.getPaymentHistory().subscribe({
      next: page => { this.paymentHistory.set(page.content); this.historyLoading.set(false); },
      error: () => this.historyLoading.set(false),
    });

    const status = this.route.snapshot.queryParamMap.get('payment') as 'success' | 'pending' | 'failure' | null;
    if (status) {
      this.paymentStatus.set(status);
      sessionStorage.removeItem('pendingMpPaymentId');
      if (status === 'success') {
        const paymentId = this.route.snapshot.queryParamMap.get('payment_id')
          ?? this.route.snapshot.queryParamMap.get('collection_id');

        if (paymentId) {
          this.shopService.confirmPayment(paymentId).subscribe({
            next: () => this.shopService.getBalance().subscribe({ error: () => {} }),
            error: () => {
              this.errorMsg.set('El pago fue aprobado, pero no pudimos confirmar las coins todavía.');
              this.shopService.getBalance().subscribe({ error: () => {} });
            },
          });
        } else {
          this.shopService.getBalance().subscribe({ error: () => {} });
        }
      }
      setTimeout(() => this.paymentStatus.set(null), 8000);
    } else {
      const pendingId = sessionStorage.getItem('pendingMpPaymentId');
      if (pendingId) {
        this.shopService.confirmPending(Number(pendingId)).subscribe({
          next: () => {
            sessionStorage.removeItem('pendingMpPaymentId');
            this.paymentStatus.set('success');
            this.shopService.getBalance().subscribe({ error: () => {} });
            setTimeout(() => this.paymentStatus.set(null), 8000);
          },
          error: () => {
            sessionStorage.removeItem('pendingMpPaymentId');
            this.shopService.getBalance().subscribe({ error: () => {} });
          },
        });
      }
    }
  }

  getTheme(pack: BoosterPack, index: number): ReturnType<typeof inferTheme> {
    if (!PACK_THEMES[pack.id]) {
      PACK_THEMES[pack.id] = inferTheme(pack, index);
    }
    return PACK_THEMES[pack.id] as ReturnType<typeof inferTheme>;
  }

  openPack(pack: BoosterPack, index: number) {
    if (this.opening()) return;
    this.opening.set(true);
    this.errorMsg.set('');

    this.shopService.openPack(pack.id).subscribe({
      next: result => {
        this.coinDelta.set(-pack.priceCoins);
        setTimeout(() => this.coinDelta.set(null), 1400);
        this.openingPack.set(pack);
        this.openingTheme.set(inferTheme(pack, index));
        this.phase.set('intro');
        this.cards.set(result.cards.map(cardToRevealed));
        this.revealedCount.set(0);
        this.flipped.set(false);
        this.particles.set([]);
        // opening stays true while overlay is shown — reset in closePack()
      },
      error: (err) => {
        this.opening.set(false);
        const msg = err?.error?.message ?? err?.message ?? 'Error al abrir el pack';
        this.errorMsg.set(msg);
      },
    });
  }

  startOpening() {
    this.phase.set('opening');
    setTimeout(() => this.phase.set('reveal'), 1500);
  }

  flipCard() {
    if (this.flipped()) {
      if (this.isLast()) { setTimeout(() => this.phase.set('summary'), 400); }
      else { this.flipped.set(false); this.revealedCount.update(c => c + 1); this.particles.set([]); }
    } else {
      this.flipped.set(true);
      const card = this.currentCard();
      if (card && EPIC_RARITIES.has(card.rarity)) {
        const colors = ['Rare Holo EX', 'Rare Ultra', 'legendary'].includes(card.rarity)
          ? ['#ff0080', '#ffd700', '#00ff80', '#00d4ff', '#a855f7']
          : ['#c9a227', '#e8c547', '#fde68a'];
        const count = ['Rare Holo EX', 'Rare Ultra', 'legendary'].includes(card.rarity) ? 30 : 16;
        this.particles.set(Array.from({ length: count }, (_, i) => {
          const angle = Math.random() * Math.PI * 2;
          const dist = 80 + Math.random() * 180;
          return { id: i + Date.now(), tx: Math.cos(angle) * dist + 'px', ty: Math.sin(angle) * dist + 'px', color: colors[Math.floor(Math.random() * colors.length)], size: 4 + Math.random() * 6, delay: Math.random() * 0.2 };
        }));
        setTimeout(() => this.particles.set([]), 1500);
      }
    }
  }

  // Plain boolean flag — synchronous, no race condition possible
  private redirectingToMp = false;

  buyCoins(pkg: CoinPackage) {
    if (this.redirectingToMp) return;
    this.redirectingToMp = true;
    this.buyingPackageId.set(pkg.id);
    this.errorMsg.set('');

    this.shopService.createPreference(pkg.id).pipe(take(1)).subscribe({
      next: ({ checkoutUrl, localPaymentId }) => {
        if (!checkoutUrl) {
          this.errorMsg.set('No se pudo abrir Mercado Pago.');
          this.redirectingToMp = false;
          this.buyingPackageId.set(null);
          return;
        }
        window.open(checkoutUrl, '_blank');
        this.confirmingPayment.set(true);
        this.startPaymentPolling(localPaymentId);
      },
      error: (err) => {
        const detail = err?.error?.message ?? err?.message;
        this.errorMsg.set(detail
          ? `No se pudo iniciar el pago: ${detail}`
          : 'No se pudo iniciar el pago con Mercado Pago.');
        this.redirectingToMp = false;
        this.buyingPackageId.set(null);
      },
    });
  }

  private startPaymentPolling(localPaymentId: number) {
    const stopPoll$ = new Subject<void>();
    const MAX_ATTEMPTS = 40;
    let attempts = 0;

    const timeoutId = setTimeout(() => {
      stopPoll$.next();
      this.confirmingPayment.set(false);
      this.redirectingToMp = false;
      this.buyingPackageId.set(null);
      this.errorMsg.set('Tiempo de espera agotado. Si pagaste, el saldo se actualizará pronto.');
    }, 120000);

    interval(3000).pipe(
      takeUntil(stopPoll$),
      takeUntil(this.destroy$),
      exhaustMap(() =>
        this.shopService.confirmPending(localPaymentId).pipe(
          map(() => true),
          catchError(() => { attempts++; return of(false); })
        )
      ),
      filter(confirmed => confirmed || attempts >= MAX_ATTEMPTS),
      take(1)
    ).subscribe({
      next: (confirmed) => {
        clearTimeout(timeoutId);
        stopPoll$.next();
        this.confirmingPayment.set(false);
        this.redirectingToMp = false;
        this.buyingPackageId.set(null);
        if (confirmed) {
          this.paymentStatus.set('success');
          this.shopService.getBalance().subscribe({ error: () => {} });
          setTimeout(() => this.paymentStatus.set(null), 8000);
        }
      }
    });
  }

  ngOnDestroy() { this.destroy$.next(); this.destroy$.complete(); }

  closePack() { this.openingPack.set(null); this.opening.set(false); }

  goToCollection() {
    this.openingPack.set(null);
    this.opening.set(false);
    this.router.navigate(['/launcher/collection']);
  }

  onOverlayClick(e: MouseEvent) {
    if ((e.target as HTMLElement).classList.contains('pack-overlay') && this.phase() === 'summary') {
      this.closePack();
    }
  }

  @HostListener('document:keydown.escape')
  onEsc() { if (this.openingPack()) this.closePack(); }

  toNormalizedRarity(r: string): string {
    const map: Record<string, string> = { 'Common': 'common', 'Uncommon': 'uncommon', 'Rare': 'rare', 'Rare Holo': 'holo', 'Rare Holo EX': 'legendary', 'Rare Ultra': 'epic' };
    return map[r] ?? r.toLowerCase().replace(/\s+/g, '-');
  }
  rarityLabel(r: string) { return RARITY_LABELS[r] ?? r; }
  rarityColor(r: string) { return RARITY_COLORS[r] ?? '#9ca3af'; }
  rarityGlow(r: string) { return RARITY_GLOWS[r] ?? 'rgba(156,163,175,0.3)'; }
  isHighRarity(r: string) { return HIGH_RARITIES.has(r); }
  isEpicRarity(r: string) { return EPIC_RARITIES.has(r); }
}
