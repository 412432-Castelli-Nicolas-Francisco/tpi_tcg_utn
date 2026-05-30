<<<<<<< Updated upstream
import { ChangeDetectionStrategy, Component, HostListener, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Subject, catchError, exhaustMap, filter, interval, map, of, take, takeUntil } from 'rxjs';
import { DatePipe, DecimalPipe } from '@angular/common';
=======
import { ChangeDetectionStrategy, Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Subject, catchError, exhaustMap, filter, interval, map, of, take, takeUntil } from 'rxjs';
import { DecimalPipe } from '@angular/common';
>>>>>>> Stashed changes
import { ActivatedRoute, Router } from '@angular/router';
import { ShopService } from '../../../../shared/services/shop.service';
import { BoosterPack, CoinPackage, PaymentHistory } from '../../../../shared/models/shop.models';
import { Card } from '../../../../shared/models/card.models';
import { ShopThemeService } from '../../services/shop-theme.service';

import { ShopTabsComponent, ShopTabId } from '../../components/shop-tabs/shop-tabs.component';
import { ShopHeroBannerComponent } from '../../components/shop-hero-banner/shop-hero-banner.component';
import { PackCarouselComponent } from '../../components/pack-carousel/pack-carousel.component';
import { CoinPackageGridComponent } from '../../components/coin-package-grid/coin-package-grid.component';
import { PurchaseHistoryComponent } from '../../components/purchase-history/purchase-history.component';
import { PackOpeningOverlayComponent } from '../../components/pack-opening-overlay/pack-opening-overlay.component';

interface RevealedCard {
  id: string; name: string; emoji: string; type: string; typeIcon: string;
  rarity: string; hp: string | number; isNew: boolean; imageUrl: string;
}

function cardToRevealed(card: Card): RevealedCard {
  return {
    id: card.id,
    name: card.name,
    emoji: '🃏',
    type: card.types?.[0] ?? card.supertype,
    typeIcon: '🃏',
    rarity: card.rarity ?? 'Common',
    hp: card.hp ?? 0,
    isNew: true,
    imageUrl: card.imageSmallUrl ?? '',
  };
}

@Component({
  selector: 'app-shop',
  standalone: true,
  imports: [
    DecimalPipe,
    ShopTabsComponent,
    ShopHeroBannerComponent,
    PackCarouselComponent,
    CoinPackageGridComponent,
    PurchaseHistoryComponent,
    PackOpeningOverlayComponent,
  ],
  templateUrl: './shop.component.html',
  styleUrl: './shop.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
<<<<<<< Updated upstream
  imports: [DecimalPipe, DatePipe],
  template: `
    <div class="shop-page">
      <div class="shop-header">
        <div>
          <div class="shop-title">Tienda</div>
          <div class="shop-sub">Abrí packs y expandí tu colección</div>
        </div>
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
=======
>>>>>>> Stashed changes
})
export class ShopComponent implements OnInit, OnDestroy {
  private readonly shopService = inject(ShopService);
  private readonly themeService = inject(ShopThemeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroy$ = new Subject<void>();

<<<<<<< Updated upstream
  packs    = signal<BoosterPack[]>([]);
  loading  = signal(true);
  opening  = signal(false);
  errorMsg = signal('');
=======
  readonly activeTab = signal<ShopTabId>('featured');
  readonly packs = signal<BoosterPack[]>([]);
  readonly packsLoading = signal(true);
  readonly balance = computed(() => this.shopService.balance());
>>>>>>> Stashed changes

  readonly errorMsg = signal('');

  readonly coinPackages = signal<CoinPackage[]>([]);
  readonly coinPackagesLoading = signal(true);
  readonly buyingPackageId = signal<string | null>(null);
  readonly confirmingPayment = signal(false);
  readonly paymentStatus = signal<'success' | 'pending' | 'failure' | null>(null);

<<<<<<< Updated upstream
  openingPack  = signal<BoosterPack | null>(null);
  openingTheme = signal<ReturnType<typeof inferTheme> | null>(null);
  phase        = signal<'intro' | 'opening' | 'reveal' | 'summary'>('intro');
  cards        = signal<RevealedCard[]>([]);
  revealedCount = signal(0);
  flipped      = signal(false);
  particles    = signal<{ id: number; tx: string; ty: string; color: string; size: number; delay: number }[]>([]);
=======
  readonly paymentHistory = signal<PaymentHistory[]>([]);
  readonly historyLoading = signal(true);
>>>>>>> Stashed changes

  readonly coinDelta = signal<number | null>(null);
  readonly openingPack = signal<BoosterPack | null>(null);
  readonly openingCards = signal<RevealedCard[]>([]);

  readonly isOpening = computed(() => this.openingPack() !== null);

  ngOnInit() {
    this.loadPacks();
    this.loadCoinPackages();
    this.loadHistory();
    this.handlePaymentCallback();
  }

  private loadPacks(): void {
    this.shopService.getPacks().subscribe({
      next: p => { this.packs.set(p); this.packsLoading.set(false); },
      error: () => { this.packsLoading.set(false); this.errorMsg.set('Failed to load packs.'); },
    });
    this.shopService.getBalance().subscribe({ error: () => {} });
  }

  private loadCoinPackages(): void {
    this.shopService.getCoinPackages().subscribe({
      next: pkgs => { this.coinPackages.set(pkgs); this.coinPackagesLoading.set(false); },
      error: () => this.coinPackagesLoading.set(false),
    });
  }

  private loadHistory(): void {
    this.shopService.getPaymentHistory().subscribe({
      next: page => { this.paymentHistory.set(page.content); this.historyLoading.set(false); },
      error: () => this.historyLoading.set(false),
    });
  }

  private handlePaymentCallback(): void {
    const status = this.route.snapshot.queryParamMap.get('payment') as 'success' | 'pending' | 'failure' | null;
    if (!status) {
      this.checkPendingPayment();
      return;
    }

    this.paymentStatus.set(status);
    sessionStorage.removeItem('pendingMpPaymentId');

    if (status === 'success') {
      const paymentId = this.route.snapshot.queryParamMap.get('payment_id')
        ?? this.route.snapshot.queryParamMap.get('collection_id');
      if (paymentId) {
        this.shopService.confirmPayment(paymentId).subscribe({
          next: () => this.shopService.getBalance().subscribe({ error: () => {} }),
          error: () => {
            this.errorMsg.set('Payment approved but coins could not be credited yet.');
            this.shopService.getBalance().subscribe({ error: () => {} });
          },
        });
      } else {
        this.shopService.getBalance().subscribe({ error: () => {} });
      }
    }
    setTimeout(() => this.paymentStatus.set(null), 8000);
  }

  private checkPendingPayment(): void {
    const pendingId = sessionStorage.getItem('pendingMpPaymentId');
    if (!pendingId) return;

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

  onTabChange(tabId: ShopTabId): void {
    this.activeTab.set(tabId);
  }

  onBrowsePacks(): void {
    this.activeTab.set('packs');
  }

  onBuyPack(pack: BoosterPack): void {
    this.shopService.openPack(pack.id).subscribe({
      next: result => {
        this.openingPack.set(pack);
        this.openingCards.set(result.cards.map(cardToRevealed));
      },
      error: (err) => {
        const msg = err?.error?.message ?? err?.message ?? 'Failed to open pack';
        this.errorMsg.set(msg);
      },
    });
  }

  onCloseOverlay(): void {
    this.openingPack.set(null);
    this.router.navigate([], { queryParams: { payment: null, payment_id: null, collection_id: null }, queryParamsHandling: 'merge' });
  }

  onBuyCoins(pkg: CoinPackage): void {
    if (this.buyingPackageId()) return;
    this.buyingPackageId.set(pkg.id);
    this.errorMsg.set('');

    this.shopService.createPreference(pkg.id).pipe(take(1)).subscribe({
      next: ({ checkoutUrl, localPaymentId }) => {
        if (!checkoutUrl) {
          this.errorMsg.set('Could not open Mercado Pago.');
          this.buyingPackageId.set(null);
          return;
        }
        window.open(checkoutUrl, '_blank');
        this.confirmingPayment.set(true);
        this.startPaymentPolling(localPaymentId);
      },
      error: (err) => {
        const detail = err?.error?.message ?? err?.message;
        this.errorMsg.set(detail ? `Payment initiation failed: ${detail}` : 'Payment initiation failed.');
        this.buyingPackageId.set(null);
      },
    });
  }

  private startPaymentPolling(localPaymentId: number): void {
    const stopPoll$ = new Subject<void>();
    const MAX_ATTEMPTS = 40;
    let attempts = 0;

    const timeoutId = setTimeout(() => {
      stopPoll$.next();
      this.confirmingPayment.set(false);
      this.buyingPackageId.set(null);
      this.errorMsg.set('Payment timeout. If you paid, your balance will update shortly.');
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
        this.buyingPackageId.set(null);
        if (confirmed) {
          this.paymentStatus.set('success');
          this.shopService.getBalance().subscribe({ error: () => {} });
          setTimeout(() => this.paymentStatus.set(null), 8000);
        }
      }
    });
  }

<<<<<<< Updated upstream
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
=======
  getOpeningTheme() {
    const pack = this.openingPack();
    if (!pack) return null;
    const index = this.packs().findIndex(p => p.id === pack.id);
    return this.themeService.getTheme(pack, index);
>>>>>>> Stashed changes
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
